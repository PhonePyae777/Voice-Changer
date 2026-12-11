# Voice Studio

A private, browser-based voice editing starter app. Audio is decoded and processed locally in the browser; there is no login, upload endpoint, analytics or subscription.

## Run locally

1. Install Node.js 20 or newer.
2. Extract this folder.
3. In a terminal inside the folder, run:

   ```bash
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite (usually `http://localhost:5173`).

## Included working features

- MP3, WAV and M4A file import (M4A support depends on browser codec support).
- Speed and pitch controls for preview.
- Local adaptive noise suppression and vocal EQ / soft compression processing.
- Before / after playback selection, waveform display and seeking.
- MP3 export at 192 or 320 Kbps.

## Important processing note

This is a functional local-DSP MVP, not a neural-AI product. The noise reducer is an adaptive expander/noise gate and the vocal polish is an EQ/soft-compression chain. They can help with steady background noise and vocal presence, but they are not equivalent to trained AI source separation, RNNoise-class denoising or a true automatic pitch-correction model. The pitch control in the preview/export uses browser detune; depending on browser implementation it can affect duration as well as pitch. For studio-grade independent time-stretch/pitch-shift and genuine AI denoising/autotune, integrate dedicated models or a processing backend. Do not advertise those capabilities as AI until that integration is implemented and tested.

## Browser notes

- Chrome / Edge desktop are recommended.
- Very long or high-resolution recordings may require substantial RAM for offline rendering.
- M4A decoding depends on the installed browser codecs.
