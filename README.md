# Sweet Times — Forest greeting

A **14-second film** made with procedural Three.js geometry, animation, textures, and synthesized audio. Foliage parts to reveal a forest clearing; the crowned Sweet Times mascot waves and says “hello.”

[Open the browser demo](https://raw.githack.com/budhi-halim/video/master/index.html) — serves the committed files from this repository. If the source notice appears, choose **Open the page**.

[GitHub Pages address](https://budhi-halim.github.io/video/) — available after the one-time Pages activation described below.

[Watch the rendered draft](./previews/forest-greeting.mp4) — a 640 × 360, 24 fps preview generated from this same Three.js scene and soundtrack. The browser automatically shows this video if WebGL is unavailable. Your local export can use higher settings.

## Preview and render

The published page requires no installation or API key. Use a current desktop Chrome or Edge browser with graphics acceleration enabled. The website delivers the application; **your computer renders and encodes the video locally**.

1. Press **Play film**. Use the timeline, restart, mute, fullscreen, or **Jump to greeting** controls to inspect the scene.
2. Choose the output resolution: **720p, 1080p, 1440p, or 4K**.
3. Choose **24, 30, 60, or 120 fps**, a quality preset, and an available file format. The page checks encoder support for the selected settings.
4. Set **Include soundtrack**, then press **Render & save**.
5. Where supported, choose a destination file before rendering begins. Otherwise, the finished video is downloaded and a **Download finished video** link remains available.

The default is **1920 × 1080, 60 fps, High quality, with audio**: 840 frames over exactly 14 seconds. MP4 uses H.264 video and AAC audio. WebM uses VP9 and Opus and is available when those encoders are supported. Preview mute affects playback only; **Include soundtrack** determines whether the exported video contains sound.

**Save soundtrack WAV** exports the synthesized stereo soundtrack separately. **Cancel render** stops an export and returns to the preview. A streamed destination file is committed only after the render finishes successfully.

### Quality and performance

| Preset | Rendering settings |
| --- | --- |
| Draft | Shadow maps at 2048 × 2048; ambient occlusion and bloom disabled |
| High | Shadow maps at 2048 × 2048; ambient occlusion and bloom enabled |
| Ultra | Shadow maps at 4096 × 4096; ambient occlusion and bloom enabled |

The renderer uses WebGL, physically based materials, shadow maps, ground-truth ambient occlusion, multisample anti-aliasing, bloom, fog, and color output processing. The lighting pipeline is rasterized; this project does not use a path tracer.

Export evaluates every frame at its exact timestamp. A slow export can still produce smooth 60 or 120 fps playback; preview performance does not determine the exported frame count. Higher resolution, frame rate, and quality require more work. **4K/120 fps is a selectable configuration, not a guaranteed encoding capability or real-time performance target.**

The browser chooses the rendering device and encoder. A hardware-encoding preference does not guarantee use of a particular GPU or NVIDIA encoder. If a setting is unsupported or a render fails, reduce resolution or frame rate, or use another available format. Keep the page open and the computer awake until export finishes. Larger files stream to disk when the browser's save-file API is available; the download fallback retains the completed compressed file in memory.

## Sound and procedural assets

The forest, foliage, mascot, textures, motion, and camera path are created by code. Geometry placement and animation use fixed seeds and explicit timeline values.

Music, wind, rustling leaves, and birds are synthesized from oscillators and filtered noise. The spoken greeting is synthesized locally by the bundled **meSpeak/eSpeak** engine, then mixed into the same 48 kHz stereo soundtrack used for preview and export. Its voice has a deliberately synthetic character. It does not use a cloud speech service or an installed operating-system voice. No external prerecorded video, music, or image textures are used to build the film. The optional rendered draft is an output of this code, and is not used by the interactive 3D renderer or video exporter.

## Run locally

Local development requires Node.js and npm. From the project directory:

```sh
npm ci
npm run build
npm start
```

Open [http://localhost:4173](http://localhost:4173). Stop the server with **Ctrl+C**. Use the HTTP preview instead of opening `index.html` directly as a local file.

The built browser bundle is included in `assets/`. To preview that existing build, only `npm start` is needed; installing dependencies is necessary when rebuilding or developing. On Windows, **Start-preview.cmd** starts the included preview server and opens the browser, provided Node.js is installed.

After editing a source file, run `npm run build` and reload the page. The build produces `assets/app.js`, its license-notice companion, and `.nojekyll`. The application is a static site: `index.html`, `styles.css`, and `assets/` can be served by GitHub Pages or another static host. Publishing does not move video rendering to that host.

## GitHub Pages publishing

The **Build and publish forest film** workflow builds the app, verifies and includes the corresponding dependency source archives, and commits the generated browser bundle. The repository ZIP therefore includes a ready-built local preview.

For the first publication, open repository **Settings → Pages** and choose **GitHub Actions** as the source. Then rerun **Build and publish forest film** from the **Actions** tab. Subsequent source changes publish automatically. Until Pages is enabled, the workflow builds the complete project and skips deployment.

## Code layout

| File | Purpose |
| --- | --- |
| `src/app.js` | Player controls, audio playback, export settings, and progress |
| `src/movie.js` | Scene assembly, camera, lights, postprocessing, and the 14-second timeline |
| `src/forest.js` | Trees, foliage, ground, and forest details |
| `src/mascot.js` | Procedural mascot and greeting animation |
| `src/procedural.js` | Shared geometry, texture, and seeded-random helpers |
| `src/audio.js` | Stereo soundtrack synthesis, mixing, and mouth-motion timing |
| `src/speech.js` | Bundled speech-engine integration and greeting synthesis |
| `src/exporter.js` | Explicit-time frame rendering, codec checks, audio muxing, cancellation, and saving |
| `scripts/build.mjs` | Static browser bundle |
| `scripts/serve.mjs` | Local preview server |

## Validation

- The complete 14-second draft was rendered from this scene with native EGL/GLES in Node, including the production soundtrack and mouth-motion envelope. All 336 frame checks returned zero graphics errors. The resulting H.264/AAC file was verified as 640 × 360, 24 fps, 14.000 seconds, with stereo 48 kHz audio.
- High-quality stills with ambient occlusion and bloom were rendered and inspected at the opening and greeting. The foliage covers the first frame, and the mascot's crown, body, and waving hand remain visible after the reveal.
- The real browser export pipeline was exercised independently with the [encoder diagnostic](./diagnostics/export.html). Its WebM output contained the expected 30 video frames at 30 fps and stereo 48 kHz audio; channel tones were decoded and checked. Compressed audio may add a small amount of container padding.

The review browser did not expose WebGL, so a full browser 3D export and hardware-accelerated MP4 encoding were not tested in that environment. Higher-resolution and 120-fps exports depend on the user's browser, GPU, and supported encoders.

## Licenses

The combined application is distributed under **GNU GPL version 3**, including the bundled GPL-licensed meSpeak/eSpeak engine. Three.js and esbuild carry MIT licenses; Mediabunny carries MPL 2.0 with the combined-work distribution provisions described in the notices.

See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the exact component versions, license texts, source locations, and redistribution details. Sweet Times branding and separately supplied reference artwork retain their respective rights; the software license does not grant trademark rights.
