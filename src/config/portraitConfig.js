/**
 * Default portrait configuration.
 * Positions are fractions of the photo:
 *   x: 0 (left edge) -> 1 (right edge)
 *   y: 0 (top edge)  -> 1 (bottom edge)
 *
 * Press `C` in the app to click the left eye, right eye, and chin.
 * Press `D` in the app to visualize these shapes over the photo.
 */
export const DEFAULT_PORTRAIT_CONFIG = {
  // Eye centres and radii (fractions of width / height) for blinking & gaze
  eyes: [
    { x: 0.425, y: 0.41, rx: 0.045, ry: 0.022 },
    { x: 0.575, y: 0.41, rx: 0.045, ry: 0.022 },
  ],
  // Face oval: dark areas outside this oval are treated as hair (unless inside `body`)
  face: {
    cx: 0.5,
    cy: 0.43,
    rx: 0.195,
    ry: 0.235,
  },
  // Direction the hair blows: x: 1 right, x: -1 left, y: -0.2 slightly up
  wind: { x: 1, y: -0.2 },
  // Dark clothing polygons so they breathe instead of blowing like hair
  body: [
    [
      [0.08, 0.78],
      [0.92, 0.78],
      [0.98, 1.0],
      [0.02, 1.0],
    ],
  ],
  // Optional outline of a visible hand (array of [x, y] points)
  hand: [],
  // Optional fingers as polylines from knuckle to fingertip
  fingers: [],
};

export const RAMP_PRESETS = {
  classic: ' .:-~=+*?!7%8@0',
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  bold: ' .:-=+*#%@',
  blocks: ' ░▒▓█',
};

export const ENGINE_DEFAULTS = {
  CHAR_SIZE: 5.5,
  RAMP: RAMP_PRESETS.classic,
  REVEAL_SECONDS: 3.4,
  GAMMA: 0.95,
  CONTRAST: 1.25,
  LOCAL_DETAIL: 1.55,
  EDGE_SHARPEN: 0.28,
  BG_TOLERANCE: 44,
  GLOW: 0.24,
  WIDTH_SCALE: 1.25,
};

/**
 * Computes `eyes` and `face` config from 3 calibration clicks in normalized [0..1] coords:
 *   leftEye, rightEye, chin
 */
export function buildConfigFromCalibration(leftEye, rightEye, chin) {
  const lx = leftEye.x;
  const ly = leftEye.y;
  const rx = rightEye.x;
  const ry = rightEye.y;

  const eyeDist = Math.hypot(rx - lx, ry - ly);
  const eyeRx = Math.max(0.025, Math.min(0.08, eyeDist * 0.26));
  const eyeRy = Math.max(0.014, Math.min(0.045, eyeDist * 0.13));

  const cx = (lx + rx) / 2;
  const eyesY = (ly + ry) / 2;
  const chinDist = Math.max(0.08, chin.y - eyesY);

  return {
    eyes: [
      { x: round4(lx), y: round4(ly), rx: round4(eyeRx), ry: round4(eyeRy) },
      { x: round4(rx), y: round4(ry), rx: round4(eyeRx), ry: round4(eyeRy) },
    ],
    face: {
      cx: round4(cx),
      cy: round4(eyesY + chinDist * 0.08),
      rx: round4(Math.max(0.11, Math.min(0.32, eyeDist * 1.15))),
      ry: round4(Math.max(0.13, Math.min(0.38, chinDist * 0.96))),
    },
  };
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

export function formatConfigSnippet(eyes, face) {
  return `eyes: ${JSON.stringify(eyes)},\nface: ${JSON.stringify(face)},`;
}
