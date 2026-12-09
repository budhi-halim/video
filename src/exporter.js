import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';

const activeRenderers = new WeakSet();
const CONTAINERS = {
  mp4: { container: 'mp4', videoCodec: 'avc', audioCodec: 'aac', mimeType: 'video/mp4', label: 'MP4 · H.264 + AAC' },
  webm: { container: 'webm', videoCodec: 'vp9', audioCodec: 'opus', mimeType: 'video/webm', label: 'WebM · VP9 + Opus' },
};

function abortError() {
  return new DOMException('The video export was cancelled.', 'AbortError');
}

function checkAbort(signal) {
  if (signal?.aborted) throw abortError();
}

function dimensions(width, height, fps) {
  if (![width, height].every((n) => Number.isInteger(n) && n >= 2 && n % 2 === 0)) {
    throw new RangeError('Export width and height must be positive, even pixel dimensions.');
  }
  if (!Number.isFinite(fps) || fps < 1 || fps > 240) {
    throw new RangeError('Choose a frame rate between 1 and 240 fps.');
  }
}

/** A target bitrate, not a claim that every encoder will produce this exact size. */
export function getVideoBitrate(width, height, fps, quality = 'high') {
  const factor = quality === 'draft' ? 0.065 : quality === 'ultra' ? 0.16 : 0.11;
  return Math.round(Math.min(100_000_000, Math.max(5_000_000, width * height * fps * factor)));
}

const safeCheck = async (check) => {
  try { return await check(); } catch { return false; }
};

/**
 * Run when settings change, before the Render button is clicked. A positive check
 * confirms the requested configuration, not the physical GPU chosen by Chrome.
 */
export async function getExportCapabilities({
  width = 1920,
  height = 1080,
  fps = 60,
  quality = 'high',
  hasAudio = true,
  sampleRate = 48000,
  numberOfChannels = 2,
} = {}) {
  dimensions(width, height, fps);
  const videoBitrate = getVideoBitrate(width, height, fps, quality);
  const base = { width, height, fps, videoBitrate, hasAudio, sampleRate, numberOfChannels };
  if (globalThis.isSecureContext === false) {
    return { ...base, supported: false, formats: [], preferred: null, reason: 'Open this page over HTTPS to export a video.' };
  }
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined' || (hasAudio && typeof AudioEncoder === 'undefined')) {
    return { ...base, supported: false, formats: [], preferred: null, reason: 'This browser does not expose the required video/audio encoders. Try a current desktop Chrome or Edge browser.' };
  }

  const videoConfig = { width, height, frameRate: fps, quality: new Quality({ bitrate: videoBitrate }) };
  const audioConfig = { sampleRate, numberOfChannels, quality: new Quality({ bitrate: 192_000 }) };
  const checked = await Promise.all(Object.values(CONTAINERS).map(async (format) => {
    const [hardware, automatic, audio] = await Promise.all([
      safeCheck(() => canEncodeVideo(format.videoCodec, { ...videoConfig, hardwareAcceleration: 'prefer-hardware' })),
      safeCheck(() => canEncodeVideo(format.videoCodec, { ...videoConfig, hardwareAcceleration: 'no-preference' })),
      hasAudio ? safeCheck(() => canEncodeAudio(format.audioCodec, audioConfig)) : true,
    ]);
    if ((!hardware && !automatic) || !audio) return null;
    return {
      ...format,
      hardwareAcceleration: hardware ? 'prefer-hardware' : 'no-preference',
      // This is a preference accepted by the browser, not a verified NVENC status.
      hardwarePreferred: hardware,
      videoBitrate,
      audioBitrate: hasAudio ? 192_000 : 0,
    };
  }));
  const formats = checked.filter(Boolean);
  return {
    ...base,
    supported: formats.length > 0,
    formats,
    preferred: formats[0] || null,
    reason: formats.length ? '' : `This browser cannot encode ${width} × ${height} at ${fps} fps with these audio settings. Try a lower resolution or frame rate.`,
  };
}

function outputFilename(filename, container) {
  const stem = (filename || 'forest-hello').replace(/\.(mp4|webm)$/i, '');
  return `${stem}.${container}`;
}

/**
 * Call this directly from the click handler BEFORE awaiting anything else. The
 * browser's save picker needs that user gesture. The file is not opened for
 * writing until exportMovie has checked codecs and is ready to render.
 */
export async function prepareExportTarget({ container = 'mp4', filename = 'forest-hello', preferFile = true } = {}) {
  const format = CONTAINERS[container];
  if (!format) throw new Error('Choose MP4 or WebM for the export.');
  const name = outputFilename(filename, container);
  if (preferFile && typeof globalThis.showSaveFilePicker === 'function') {
    try {
      const fileHandle = await globalThis.showSaveFilePicker({
        suggestedName: name,
        types: [{ description: format.label, accept: { [format.mimeType]: [`.${container}`] } }],
      });
      return { mode: 'file', fileHandle, container, filename: fileHandle.name || name };
    } catch (error) {
      // An embedded preview can disallow the picker. A regular download remains
      // available. Cancelling/denying the picker itself must cancel the action.
      if (error?.name !== 'SecurityError') throw error;
    }
  }
  return { mode: 'download', container, filename: name };
}

function yieldToBrowser() {
  // Unlike requestAnimationFrame, this is not tied to display refresh rate.
  if (globalThis.scheduler?.yield) return globalThis.scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function audioSlice(source, offset, length) {
  const part = new AudioBuffer({
    numberOfChannels: source.numberOfChannels,
    length,
    sampleRate: source.sampleRate,
  });
  if (offset < source.length) {
    const end = Math.min(source.length, offset + length);
    for (let channel = 0; channel < source.numberOfChannels; channel++) {
      part.copyToChannel(source.getChannelData(channel).subarray(offset, end), channel);
    }
  }
  // Unfilled samples remain zero, padding short soundtracks with silence.
  return part;
}

/**
 * Deterministic, offline export. renderFrame(time, options) must draw the finished
 * image into renderer.domElement; it can return a Promise for asynchronous work.
 * The preview loop must be paused by the caller until this Promise settles.
 *
 * onProgress receives {phase, progress, frame, totalFrames, elapsedSeconds,
 * etaSeconds}. Use the returned Blob for a download when savedToDisk is false.
 */
export async function exportMovie({
  renderer,
  scene,
  camera,
  renderFrame,
  audioBuffer = null,
  duration = 14,
  width = 1920,
  height = 1080,
  fps = 60,
  quality = 'high',
  container = 'auto',
  target = null,
  filename = 'forest-hello',
  onProgress = () => {},
  signal,
} = {}) {
  dimensions(width, height, fps);
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Choose a positive video duration.');
  if (!renderer?.domElement) throw new Error('The video renderer is not ready.');
  if (!renderFrame && (!scene || !camera)) throw new Error('A renderFrame callback or scene and camera is required.');
  if (activeRenderers.has(renderer)) throw new Error('A video is already being exported.');
  checkAbort(signal);
  activeRenderers.add(renderer);

  const started = performance.now();
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const actualDuration = totalFrames / fps;
  let output;
  let fileWritable;
  let videoSource;
  let audioSource;
  let cancellation;
  let rendererResized = false;
  let currentFrame = 0;
  let bytesWritten = 0;
  let previousSize;
  let previousPixelRatio;
  let previousAspect;
  let wakeLock;
  let fileCommitted = false;

  const progress = (phase, fraction, frame = currentFrame) => {
    const elapsedSeconds = (performance.now() - started) / 1000;
    onProgress({
      phase,
      progress: Math.min(1, Math.max(0, fraction)),
      frame,
      totalFrames,
      elapsedSeconds,
      etaSeconds: frame > 0 && frame < totalFrames ? elapsedSeconds * (totalFrames - frame) / frame : null,
    });
  };
  const cancelOutput = () => {
    if (output && !cancellation && output.state !== 'finalized' && output.state !== 'canceled') {
      cancellation = output.cancel().catch(() => {});
    }
    return cancellation;
  };
  const handleAbort = () => { cancelOutput(); };
  signal?.addEventListener('abort', handleAbort, { once: true });

  try {
    progress('preparing', 0);
    const capabilities = await getExportCapabilities({
      width, height, fps, quality,
      hasAudio: Boolean(audioBuffer),
      sampleRate: audioBuffer?.sampleRate || 48000,
      numberOfChannels: audioBuffer?.numberOfChannels || 2,
    });
    checkAbort(signal);
    const requested = target?.container || container;
    const format = requested === 'auto' ? capabilities.preferred : capabilities.formats.find((item) => item.container === requested);
    if (!format) {
      const fallback = capabilities.preferred?.container.toUpperCase();
      throw new Error(fallback
        ? `${requested.toUpperCase()} is unavailable for these settings. Choose ${fallback} in the export settings.`
        : capabilities.reason);
    }
    const name = target?.filename || outputFilename(filename, format.container);

    // A wake lock is optional; browsers can decline it in hidden tabs. Rendering
    // is frame driven either way, so a pause never changes the resulting timing.
    if (globalThis.navigator?.wakeLock && globalThis.document?.visibilityState === 'visible') {
      try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* optional */ }
    }
    checkAbort(signal);

    let outputTarget;
    if (target?.mode === 'file') {
      fileWritable = await target.fileHandle.createWritable();
      checkAbort(signal);
      // Keep the actual file transaction open until finalize succeeds. A failed
      // or cancelled render aborts it, preserving an existing destination file.
      const proxy = new WritableStream({
        async write(chunk) {
          checkAbort(signal);
          await fileWritable.write(chunk);
          bytesWritten = Math.max(bytesWritten, chunk.position + chunk.data.byteLength);
        },
      });
      outputTarget = new StreamTarget(proxy, { chunked: true, chunkSize: 2 ** 20 });
    } else {
      outputTarget = new BufferTarget();
    }

    output = new Output({
      // MP4 metadata at the end avoids retaining every compressed frame in RAM.
      format: format.container === 'mp4' ? new Mp4OutputFormat({ fastStart: false }) : new WebMOutputFormat(),
      target: outputTarget,
    });
    previousSize = { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; return this; } };
    renderer.getSize(previousSize);
    previousPixelRatio = renderer.getPixelRatio();
    previousAspect = camera?.aspect;
    rendererResized = true;
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    if (camera && 'aspect' in camera) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    videoSource = new CanvasSource(renderer.domElement, {
      codec: format.videoCodec,
      quality: new Quality({ bitrate: format.videoBitrate }),
      hardwareAcceleration: format.hardwareAcceleration,
      latencyMode: 'quality',
      keyFrameInterval: 2,
      alpha: 'discard',
    });
    output.addVideoTrack(videoSource, { frameRate: fps });
    if (audioBuffer) {
      audioSource = new AudioBufferSource({
        codec: format.audioCodec,
        quality: new Quality({ bitrate: format.audioBitrate }),
      });
      output.addAudioTrack(audioSource);
    }
    await output.start();
    checkAbort(signal);

    const audioTotal = audioBuffer ? Math.round(actualDuration * audioBuffer.sampleRate) : 0;
    const audioChunk = audioBuffer ? Math.round(audioBuffer.sampleRate / 2) : 0;
    let audioOffset = 0;
    let lastYield = performance.now();
    let lastProgress = 0;

    const addAudioThrough = async (seconds) => {
      if (!audioSource) return;
      const through = Math.min(audioTotal, Math.round(seconds * audioBuffer.sampleRate));
      while (audioOffset < through) {
        checkAbort(signal);
        const length = Math.min(audioChunk, audioTotal - audioOffset);
        const part = audioSlice(audioBuffer, audioOffset, length);
        await audioSource.add(part);
        audioOffset += length;
      }
    };

    for (let frame = 0; frame < totalFrames; frame++) {
      checkAbort(signal);
      const t = frame / fps;
      // Interleave half-second audio chunks instead of storing a complete
      // compressed video while its audio track catches up at the end.
      await addAudioThrough(Math.min(actualDuration, t + 1 / fps));
      checkAbort(signal);
      const context = renderer.getContext?.();
      if (context?.isContextLost?.()) throw new Error('The graphics context was lost. Reload the page and try a lower render setting.');
      if (renderFrame) {
        await renderFrame(t, { width, height, quality, exporting: true, frame, fps });
      } else {
        renderer.render(scene, camera);
      }
      checkAbort(signal);
      // Capture immediately after drawing. CanvasSource owns and closes its
      // VideoSample, and awaiting add() propagates encoder/writer backpressure.
      await videoSource.add(t, 1 / fps, { keyFrame: frame % Math.max(1, Math.round(fps * 2)) === 0 });
      currentFrame = frame + 1;
      const now = performance.now();
      if (now - lastProgress >= 100 || currentFrame === totalFrames) {
        progress('rendering', 0.96 * currentFrame / totalFrames);
        lastProgress = now;
      }
      if (now - lastYield >= 24) {
        await yieldToBrowser();
        lastYield = performance.now();
      }
    }

    await addAudioThrough(actualDuration);
    videoSource.close();
    audioSource?.close();
    checkAbort(signal);
    progress('finalizing', 0.97);
    await yieldToBrowser();
    checkAbort(signal);
    await output.finalize();
    checkAbort(signal);

    let blob = null;
    if (fileWritable) {
      await fileWritable.close();
      fileCommitted = true;
    } else {
      blob = new Blob([outputTarget.buffer], { type: format.mimeType });
      bytesWritten = blob.size;
    }
    progress('done', 1, totalFrames);
    return {
      savedToDisk: Boolean(fileWritable),
      filename: name,
      blob,
      container: format.container,
      mimeType: format.mimeType,
      videoCodec: format.videoCodec,
      audioCodec: audioBuffer ? format.audioCodec : null,
      hardwareAcceleration: format.hardwareAcceleration,
      width,
      height,
      fps,
      duration: actualDuration,
      frames: totalFrames,
      bytes: bytesWritten,
      elapsedSeconds: (performance.now() - started) / 1000,
    };
  } catch (error) {
    await cancelOutput();
    if (fileWritable && !fileCommitted) {
      try { await fileWritable.abort(error); } catch { /* already aborted */ }
    }
    if (signal?.aborted || error?.name === 'AbortError') throw abortError();
    throw error;
  } finally {
    signal?.removeEventListener('abort', handleAbort);
    if (rendererResized) {
      // Shrink the logical size before restoring a high preview pixel ratio;
      // doing the reverse can briefly allocate an unnecessary 8K framebuffer.
      renderer.setSize(previousSize.x, previousSize.y, false);
      renderer.setPixelRatio(previousPixelRatio);
      if (camera && previousAspect !== undefined) {
        camera.aspect = previousAspect;
        camera.updateProjectionMatrix();
      }
    }
    try { await wakeLock?.release(); } catch { /* already released */ }
    activeRenderers.delete(renderer);
  }
}

/** Optional convenience for the Blob fallback; callers can instead show a link. */
export function downloadExport(result) {
  if (!result?.blob) return;
  const url = URL.createObjectURL(result.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = result.filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
