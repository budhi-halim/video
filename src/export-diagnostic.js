import { exportMovie, getExportCapabilities } from './exporter.js';

const WIDTH = 640;
const HEIGHT = 360;
const FPS = 30;
const DURATION = 1;
const SAMPLE_RATE = 48000;
const byId = (id) => document.getElementById(id);
const canvas = byId('canvas');
const context = canvas.getContext('2d', { alpha: false });
const renderButton = byId('render');
const cancelButton = byId('cancel');
const formatSelect = byId('format');
const status = byId('status');
const progress = byId('progress');
const download = byId('download');
const outputVideo = byId('output-video');
let activeController = null;
let resultUrl = null;

// The production exporter needs only this small renderer interface. Keeping the
// actual encoder/muxer unchanged makes this useful in browsers without WebGL.
let logicalWidth = WIDTH;
let logicalHeight = HEIGHT;
let pixelRatio = 1;
function resizeCanvas() {
  canvas.width = Math.round(logicalWidth * pixelRatio);
  canvas.height = Math.round(logicalHeight * pixelRatio);
}
const renderer = {
  domElement: canvas,
  getSize(target) { return target.set(logicalWidth, logicalHeight); },
  getPixelRatio() { return pixelRatio; },
  setPixelRatio(value) { pixelRatio = value; resizeCanvas(); },
  setSize(width, height) { logicalWidth = width; logicalHeight = height; resizeCanvas(); },
  getContext() { return context; },
};

function renderFrame(time, { width = WIDTH, height = HEIGHT, frame = 0 } = {}) {
  context.fillStyle = '#102b39';
  context.fillRect(0, 0, width, height);
  for (let column = 0; column < 8; column++) {
    context.fillStyle = `hsl(${column * 45} 60% 35%)`;
    context.fillRect(column * width / 8, 0, width / 8, 72);
  }
  const phase = time / DURATION;
  context.fillStyle = '#a5f5cc';
  context.beginPath();
  context.arc(46 + phase * (width - 92), 164 + Math.sin(phase * Math.PI * 2) * 36, 27, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ffffff';
  context.font = 'bold 27px monospace';
  context.fillText(`FRAME ${String(frame + 1).padStart(2, '0')} / ${FPS}`, 26, 268);
  context.font = '19px monospace';
  context.fillText(`t = ${time.toFixed(6)} s  |  ${width} × ${height}`, 26, 302);
  context.font = '15px monospace';
  context.fillText('30 fps · stereo tones: L 440 Hz / R 660 Hz', 26, 333);
}

function makeAudio() {
  const audio = new AudioBuffer({ numberOfChannels: 2, sampleRate: SAMPLE_RATE, length: SAMPLE_RATE * DURATION });
  for (let channel = 0; channel < 2; channel++) {
    const samples = audio.getChannelData(channel);
    const frequency = channel === 0 ? 440 : 660;
    for (let i = 0; i < samples.length; i++) {
      const time = i / SAMPLE_RATE;
      const envelope = Math.max(0, Math.min(1, time / 0.01, (DURATION - time) / 0.03));
      samples[i] = 0.16 * envelope * Math.sin(2 * Math.PI * frequency * time);
    }
  }
  return audio;
}

function clearPreviousResult() {
  outputVideo.pause();
  outputVideo.removeAttribute('src');
  outputVideo.load();
  outputVideo.hidden = true;
  download.hidden = true;
  download.removeAttribute('href');
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = null;
}

renderButton.addEventListener('click', async () => {
  if (activeController) return;
  activeController = new AbortController();
  renderButton.disabled = true;
  formatSelect.disabled = true;
  cancelButton.hidden = false;
  clearPreviousResult();
  progress.value = 0;
  byId('result').textContent = 'Rendering…';
  try {
    const result = await exportMovie({
      renderer,
      renderFrame,
      audioBuffer: makeAudio(),
      duration: DURATION,
      width: WIDTH,
      height: HEIGHT,
      fps: FPS,
      quality: 'high',
      container: formatSelect.value,
      target: null,
      filename: 'local-export-diagnostic',
      signal: activeController.signal,
      onProgress(update) {
        progress.value = update.progress;
        status.textContent = `${update.phase}: ${update.frame}/${update.totalFrames} frames · ${update.elapsedSeconds.toFixed(2)} seconds elapsed`;
      },
    });
    if (!result.blob) throw new Error('The diagnostic expected a downloadable Blob.');
    resultUrl = URL.createObjectURL(result.blob);
    download.href = resultUrl;
    download.download = result.filename;
    download.textContent = `Download ${result.filename} (${result.bytes.toLocaleString()} bytes)`;
    download.hidden = false;
    outputVideo.src = resultUrl;
    outputVideo.hidden = false;
    const { blob, ...metadata } = result;
    byId('result').textContent = JSON.stringify({ ...metadata, expectedAudioSamplesPerChannel: SAMPLE_RATE * DURATION }, null, 2);
    status.textContent = `Complete: ${result.frames} frames over ${result.duration.toFixed(3)} seconds, with stereo audio. Use the download link to save the file.`;
    renderFrame((FPS - 1) / FPS, { frame: FPS - 1 });
  } catch (error) {
    status.textContent = error?.name === 'AbortError' ? 'Export cancelled.' : `Export failed: ${error.message || error}`;
    byId('result').textContent = error?.stack || String(error);
    renderFrame(0);
  } finally {
    activeController = null;
    renderButton.disabled = false;
    formatSelect.disabled = false;
    cancelButton.hidden = true;
  }
});

cancelButton.addEventListener('click', () => activeController?.abort());

async function initialize() {
  if (!context) throw new Error('Canvas2D is unavailable in this browser.');
  renderFrame(0);
  const capabilities = await getExportCapabilities({
    width: WIDTH, height: HEIGHT, fps: FPS, quality: 'high', hasAudio: true,
    sampleRate: SAMPLE_RATE, numberOfChannels: 2,
  });
  byId('capabilities').textContent = JSON.stringify(capabilities, null, 2);
  formatSelect.replaceChildren();
  for (const format of capabilities.formats) {
    const option = document.createElement('option');
    option.value = format.container;
    option.textContent = format.label;
    formatSelect.append(option);
  }
  if (!capabilities.supported) {
    status.textContent = capabilities.reason;
    return;
  }
  formatSelect.value = capabilities.preferred.container;
  formatSelect.disabled = false;
  renderButton.disabled = false;
  status.textContent = 'Ready. Press Render 1-second test to create the video locally.';
}

initialize().catch((error) => {
  status.textContent = `Diagnostic could not start: ${error.message || error}`;
  byId('capabilities').textContent = error?.stack || String(error);
});
