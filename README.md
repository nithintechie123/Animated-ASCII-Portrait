# Animated ASCII Portrait (React.js)

Turn any photo into a **living portrait made of glowing ASCII characters**: it breathes, blinks, follows your cursor with its eyes, and its hair blows in the wind, strand by strand.

Built with **React + Vite** on HTML5 `<canvas>`. **Your photo never leaves your computer.**

## Quick Start

```bash
npm install
npm run dev
```

1. Open the local URL shown in the terminal.
2. You'll see a built-in animated demo portrait immediately.
3. Click **Choose photo** (or drop any image onto the page) to convert your own photo.
4. Press **`C`**, then click the **eye on the left**, the **eye on the right**, and the **bottom of the chin** to enable blinking and eye-tracking.

## Controls

| Action | Result |
|---|---|
| Move mouse | Cursor ripples, soft spotlight, and eyes follow you |
| Click / tap | Shockwave ripple spreads through the portrait |
| `C` | Calibrate eyes and chin (copies `eyes` & `face` snippet to clipboard) |
| `D` | Debug overlay showing the photo and all settings as green shapes |
| `T` | Toggle between **Dark** (glowing color on black) and **Paper** (ink on white) |
| `S` | Save current frame as a PNG |
| `R` | Replay the decoding reveal and camera pull-back |
| Drop a photo | Load a different photo instantly |

## Project Structure

- `src/App.jsx` — Full-viewport React canvas host, keyboard shortcuts, calibration, drag-and-drop, and collapsible tuning drawer.
- `src/utils/asciiEngine.js` — Edge flood-fill background removal, flyaway hair detection, local contrast boost, decoding reveal, breathing, wind-blown hair, blinking, gaze tracking, ripples, bloom/glow pass, and debug overlay.
- `src/config/portraitConfig.js` — Default `eyes`, `face`, `wind`, `body`, `hand`, and `fingers` settings plus `CHAR_SIZE`, `RAMP`, and `REVEAL_SECONDS`.
- `src/index.css` — Borderless dark/paper theme styling and floating HUD.

## Build

```bash
npm run build
```
