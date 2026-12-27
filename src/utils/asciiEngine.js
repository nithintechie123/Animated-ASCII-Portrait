import { ENGINE_DEFAULTS } from '../config/portraitConfig.js';

const SCRAMBLE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ#%@$&*+-=/:;?~!';

/**
 * Ray-casting point-in-polygon check (normalized coords).
 */
export function pointInPolygon(px, py, poly) {
  if (!poly || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-9) {
    t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  }
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hash2D(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

/**
 * Smooth 1D value noise for coherent wind-blown hair strands.
 */
function smoothNoise(t) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  const a = hash2D(i, 17.3);
  const b = hash2D(i + 1, 17.3);
  return a + (b - a) * u;
}

/**
 * Picks a directional stroke character based on local image gradient angle.
 */
function pickDirectionalStroke(gx, gy) {
  const mag = Math.hypot(gx, gy);
  if (mag < 0.03) return '~';
  // Edge tangent is perpendicular to gradient
  const angle = Math.atan2(gx, -gy); // [-PI, PI]
  const deg = ((angle * 180) / Math.PI + 180) % 180;
  if (deg < 22.5 || deg >= 157.5) return '-';
  if (deg < 67.5) return '/';
  if (deg < 112.5) return '|';
  return '\\';
}

/**
 * Draws a high-contrast, studio-lit "GNK" monogram portrait onto an offscreen canvas
 * on a clean light backdrop so ASCII conversion produces rich tonal shading and sharp edges.
 */
export function createDemoPortraitCanvas(width = 1100, height = 760) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Clean light studio background (automatically removed by edge flood-fill)
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.5;

  // Sculptural dark studio vignette plate behind GNK
  const plateGrad = ctx.createRadialGradient(
    cx,
    cy - height * 0.08,
    width * 0.05,
    cx,
    cy,
    width * 0.48
  );
  plateGrad.addColorStop(0, '#3a3a3a');
  plateGrad.addColorStop(0.48, '#1a1a1a');
  plateGrad.addColorStop(0.85, '#0c0c0c');
  plateGrad.addColorStop(1, '#050505');

  const padX = width * 0.08;
  const padY = height * 0.14;
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.roundRect(padX, padY, width - padX * 2, height - padY * 2, 42);
  ctx.fill();

  // Crisp double-line metallic inner frame
  ctx.strokeStyle = 'rgba(220, 220, 220, 0.72)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(padX + 22, padY + 22, width - (padX + 22) * 2, height - (padY + 22) * 2, 28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 130, 130, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(padX + 36, padY + 36, width - (padX + 36) * 2, height - (padY + 36) * 2, 20);
  ctx.stroke();

  // Subtle corner ticks
  const tickLen = 28;
  const corners = [
    [padX + 54, padY + 54, 1, 1],
    [width - padX - 54, padY + 54, -1, 1],
    [padX + 54, height - padY - 54, 1, -1],
    [width - padX - 54, height - padY - 54, -1, -1],
  ];
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  corners.forEach(([x, y, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * tickLen);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * tickLen, y);
    ctx.stroke();
  });

  // Top & bottom subtle accent bars
  const barGrad = ctx.createLinearGradient(cx - 220, 0, cx + 220, 0);
  barGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  barGrad.addColorStop(0.5, 'rgba(245, 245, 245, 0.85)');
  barGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(cx - 220, padY + 78, 440, 4);
  ctx.fillRect(cx - 220, height - padY - 82, 440, 4);

  // Soft overhead studio spotlight behind letters
  const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, width * 0.32);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  halo.addColorStop(0.6, 'rgba(200, 200, 200, 0.08)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(padX + 24, padY + 24, width - (padX + 24) * 2, height - (padY + 24) * 2);

  // Bold sculpted "GNK" typography with vertical metallic shading
  const fontSize = Math.round(height * 0.44);
  ctx.font = `900 ${fontSize}px "Arial Black", "Segoe UI", Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Deep shadow for 3D embossed depth
  ctx.fillStyle = '#080808';
  ctx.fillText('GNK', cx + 8, cy + 16);

  // Main luminous gradient fill
  const textGrad = ctx.createLinearGradient(0, cy - fontSize * 0.45, 0, cy + fontSize * 0.45);
  textGrad.addColorStop(0, '#ffffff');
  textGrad.addColorStop(0.32, '#f0f0f0');
  textGrad.addColorStop(0.55, '#c4c4c4');
  textGrad.addColorStop(0.85, '#969696');
  textGrad.addColorStop(1, '#e8e8e8');
  ctx.fillStyle = textGrad;
  ctx.fillText('GNK', cx, cy + 4);

  // Crisp bright rim outline on the letters
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 3;
  ctx.strokeText('GNK', cx, cy + 4);

  return canvas;
}

/**
 * Estimates the background RGB color by averaging the top/left/right border pixels
 * (ignoring transparent pixels). Falls back to pure white if corners are transparent.
 */
function estimateBorderColor(rArr, gArr, bArr, aArr, cols, rows) {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  const sample = (idx) => {
    if (aArr[idx] < 200) return;
    sumR += rArr[idx];
    sumG += gArr[idx];
    sumB += bArr[idx];
    count++;
  };

  for (let x = 0; x < cols; x++) {
    sample(x);
  }
  for (let y = 0; y < Math.floor(rows * 0.72); y++) {
    sample(y * cols);
    sample(y * cols + (cols - 1));
  }

  if (count === 0) return { r: 255, g: 255, b: 255, lum: 1, hasOpaqueBorder: false };
  const r = sumR / count;
  const g = sumG / count;
  const b = sumB / count;
  return {
    r,
    g,
    b,
    lum: (0.299 * r + 0.587 * g + 0.114 * b) / 255,
    hasOpaqueBorder: true,
  };
}

/**
 * Samples a photo source onto a high-accuracy character grid:
 * - Adaptive border-color flood-fill background removal (supports white, gray, pastel, or transparent)
 * - Percentile dynamic range normalization so every photo uses the full RAMP
 * - Sobel edge detection + local-contrast boost for razor-sharp facial features
 * - Gradient-aligned flyaway hair strokes near silhouette boundaries
 * - Root-anchored coherent strand grouping for wind animation
 */
export function analyzePortraitGrid(
  source,
  config,
  charSize = ENGINE_DEFAULTS.CHAR_SIZE,
  ramp = ENGINE_DEFAULTS.RAMP,
  tuning = {}
) {
  const srcW = source.naturalWidth || source.width;
  const srcH = source.naturalHeight || source.height;
  if (!srcW || !srcH) return null;

  const gamma = tuning.gamma ?? ENGINE_DEFAULTS.GAMMA;
  const contrast = tuning.contrast ?? ENGINE_DEFAULTS.CONTRAST;
  const localDetail = tuning.localDetail ?? ENGINE_DEFAULTS.LOCAL_DETAIL;
  const edgeSharpen = tuning.edgeSharpen ?? ENGINE_DEFAULTS.EDGE_SHARPEN;
  const bgTolerance = tuning.bgTolerance ?? ENGINE_DEFAULTS.BG_TOLERANCE;

  // Monospace character cell aspect ratio (~0.6 width : 1.0 height)
  const cellAspect = 0.6;
  const detailScale = 9.5 / Math.max(5.5, Math.min(18, charSize));
  const maxCols = 300;
  const minCols = 52;
  const idealCols = Math.round(
    Math.min(maxCols, Math.max(minCols, (srcW / srcH) * 124 * detailScale))
  );
  const cols = idealCols;
  const rows = Math.max(36, Math.round((cols * cellAspect * (srcH / srcW))));

  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, cols, rows);
  ctx.drawImage(source, 0, 0, cols, rows);

  const img = ctx.getImageData(0, 0, cols, rows).data;
  const total = cols * rows;

  const rArr = new Uint8Array(total);
  const gArr = new Uint8Array(total);
  const bArr = new Uint8Array(total);
  const aArr = new Uint8Array(total);
  const lumRaw = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = img[p];
    const g = img[p + 1];
    const b = img[p + 2];
    const a = img[p + 3];
    rArr[i] = r;
    gArr[i] = g;
    bArr[i] = b;
    aArr[i] = a;
    lumRaw[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  // 1. Adaptive edge-connected background removal
  const borderBg = estimateBorderColor(rArr, gArr, bArr, aArr, cols, rows);
  const isBg = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (idx) => {
    if (aArr[idx] < 24) return true;
    // Only auto-remove opaque backdrop if border is bright/light neutral studio backdrop
    if (!borderBg.hasOpaqueBorder || borderBg.lum < 0.72) return false;
    const dr = rArr[idx] - borderBg.r;
    const dg = gArr[idx] - borderBg.g;
    const db = bArr[idx] - borderBg.b;
    const dist = Math.hypot(dr, dg, db);
    const maxC = Math.max(rArr[idx], gArr[idx], bArr[idx]);
    const minC = Math.min(rArr[idx], gArr[idx], bArr[idx]);
    return dist < bgTolerance && maxC - minC < Math.max(24, bgTolerance * 0.78);
  };

  for (let x = 0; x < cols; x++) {
    const top = x;
    const bot = (rows - 1) * cols + x;
    if (isBgCandidate(top) && !visited[top]) {
      visited[top] = 1;
      isBg[top] = 1;
      queue[tail++] = top;
    }
    if (isBgCandidate(bot) && !visited[bot]) {
      visited[bot] = 1;
      isBg[bot] = 1;
      queue[tail++] = bot;
    }
  }
  for (let y = 0; y < rows; y++) {
    const left = y * cols;
    const right = y * cols + cols - 1;
    if (isBgCandidate(left) && !visited[left]) {
      visited[left] = 1;
      isBg[left] = 1;
      queue[tail++] = left;
    }
    if (isBgCandidate(right) && !visited[right]) {
      visited[right] = 1;
      isBg[right] = 1;
      queue[tail++] = right;
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % cols;
    const cy = (cur - cx) / cols;
    if (cx > 0 && !visited[cur - 1] && isBgCandidate(cur - 1)) {
      visited[cur - 1] = 1;
      isBg[cur - 1] = 1;
      queue[tail++] = cur - 1;
    }
    if (cx < cols - 1 && !visited[cur + 1] && isBgCandidate(cur + 1)) {
      visited[cur + 1] = 1;
      isBg[cur + 1] = 1;
      queue[tail++] = cur + 1;
    }
    if (cy > 0 && !visited[cur - cols] && isBgCandidate(cur - cols)) {
      visited[cur - cols] = 1;
      isBg[cur - cols] = 1;
      queue[tail++] = cur - cols;
    }
    if (cy < rows - 1 && !visited[cur + cols] && isBgCandidate(cur + cols)) {
      visited[cur + cols] = 1;
      isBg[cur + cols] = 1;
      queue[tail++] = cur + cols;
    }
  }

  // 2. Compute foreground luminance percentiles (2%..98%) for accurate dynamic range
  const fgSamples = [];
  for (let i = 0; i < total; i++) {
    if (!isBg[i]) fgSamples.push(lumRaw[i]);
  }
  fgSamples.sort((a, b) => a - b);
  const pLow = fgSamples.length > 20 ? fgSamples[Math.floor(fgSamples.length * 0.02)] : 0;
  const pHigh = fgSamples.length > 20 ? fgSamples[Math.floor(fgSamples.length * 0.98)] : 1;
  const lumSpan = Math.max(0.25, pHigh - pLow);

  // 3. Local contrast (radius 2) + micro-contrast (radius 1 for eyes/nose/mouth) + Sobel edge gradients
  const localLum = new Float32Array(total);
  const microLum = new Float32Array(total);
  const gradX = new Float32Array(total);
  const gradY = new Float32Array(total);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0;
      let cnt = 0;
      let mSum = 0;
      let mCnt = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= rows) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= cols) continue;
          const v = lumRaw[ny * cols + nx];
          sum += v;
          cnt++;
          if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
            mSum += v;
            mCnt++;
          }
        }
      }
      localLum[y * cols + x] = sum / cnt;
      microLum[y * cols + x] = mSum / mCnt;

      // Sobel 3x3
      const l = (dx, dy) => {
        const sx = Math.max(0, Math.min(cols - 1, x + dx));
        const sy = Math.max(0, Math.min(rows - 1, y + dy));
        return lumRaw[sy * cols + sx];
      };
      gradX[y * cols + x] =
        -l(-1, -1) + l(1, -1) - 2 * l(-1, 0) + 2 * l(1, 0) - l(-1, 1) + l(1, 1);
      gradY[y * cols + x] =
        -l(-1, -1) - 2 * l(0, -1) - l(1, -1) + l(-1, 1) + 2 * l(0, 1) + l(1, 1);
    }
  }

  // 4. Mark background pixels near foreground boundary (for flyaway hair detection)
  const nearFg = new Uint8Array(total);
  const flyRadius = 3;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (!isBg[idx]) continue;
      let found = false;
      for (let dy = -flyRadius; dy <= flyRadius && !found; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= rows) continue;
        for (let dx = -flyRadius; dx <= flyRadius; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= cols) continue;
          if (!isBg[ny * cols + nx]) {
            found = true;
            break;
          }
        }
      }
      if (found) nearFg[idx] = 1;
    }
  }

  // 5. Build cell list
  const charset = ramp && ramp.length > 0 ? ramp : ENGINE_DEFAULTS.RAMP;
  const maxIdx = charset.length - 1;
  const face = config.face || { cx: 0.5, cy: 0.43, rx: 0.2, ry: 0.24 };
  const eyes = config.eyes || [];
  const bodyPolys = config.body || [];
  const handPoly = config.hand || [];
  const fingers = config.fingers || [];

  // Derive anatomical nose & mouth zones from calibrated eyes/face
  const eyesMidX = eyes.length === 2 ? (eyes[0].x + eyes[1].x) * 0.5 : face.cx;
  const eyesMidY = eyes.length === 2 ? (eyes[0].y + eyes[1].y) * 0.5 : face.cy - face.ry * 0.1;
  const noseZone = {
    cx: eyesMidX,
    cy: eyesMidY + face.ry * 0.28,
    rx: face.rx * 0.24,
    ry: face.ry * 0.28,
  };
  const mouthZone = {
    cx: eyesMidX,
    cy: eyesMidY + face.ry * 0.62,
    rx: face.rx * 0.36,
    ry: face.ry * 0.16,
  };

  const cells = [];

  for (let y = 0; y < rows; y++) {
    const ny = (y + 0.5) / rows;
    for (let x = 0; x < cols; x++) {
      const nx = (x + 0.5) / cols;
      const idx = y * cols + x;

      // Soft edge feathering over border margin (~60px feel)
      const edgeX = Math.min(nx / 0.065, (1 - nx) / 0.065, 1);
      const edgeY = Math.min(ny / 0.055, (1 - ny) / 0.055, 1);
      const edgeFade = Math.min(edgeX, edgeY);
      const bottomFade = ny > 0.9 ? clamp01((1 - ny) / 0.1) : 1;
      const feather = Math.min(edgeFade, bottomFade);

      const lum = lumRaw[idx];
      const faceDist = Math.hypot((nx - face.cx) / face.rx, (ny - face.cy) / face.ry);

      if (isBg[idx]) {
        // Keep only genuine flyaway strands near the silhouette edge
        if (nearFg[idx] && lum < borderBg.lum - 0.08 && ny < 0.78) {
          const fChar = pickDirectionalStroke(gradX[idx], gradY[idx]);
          cells.push({
            x,
            y,
            nx,
            ny,
            r: rArr[idx],
            g: gArr[idx],
            b: bArr[idx],
            lum,
            char: fChar,
            alpha: clamp01((borderBg.lum - lum) * 1.4) * 0.46 * feather,
            kind: 'flyaway',
            eyeIdx: -1,
            hairFactor: 0.92,
            strandId: smoothNoise(ny * 14 + nx * 3),
            seed: hash2D(x, y),
            faceDist,
            fingerGlint: 0,
            edgeMag: Math.hypot(gradX[idx], gradY[idx]),
          });
        }
        continue;
      }

      // Check eye membership
      let eyeIdx = -1;
      for (let e = 0; e < eyes.length; e++) {
        const eye = eyes[e];
        const ed = Math.hypot((nx - eye.x) / eye.rx, (ny - eye.y) / eye.ry);
        if (ed <= 1.06) {
          eyeIdx = e;
          break;
        }
      }

      const inFace = faceDist <= 1.0;

      let inBody = false;
      for (let p = 0; p < bodyPolys.length; p++) {
        if (pointInPolygon(nx, ny, bodyPolys[p])) {
          inBody = true;
          break;
        }
      }

      const inHand = pointInPolygon(nx, ny, handPoly);
      let fingerGlint = 0;
      if (fingers.length > 0) {
        for (let f = 0; f < fingers.length; f++) {
          const line = fingers[f];
          for (let s = 0; s < line.length - 1; s++) {
            const d = pointToSegmentDist(
              nx,
              ny,
              line[s][0],
              line[s][1],
              line[s + 1][0],
              line[s + 1][1]
            );
            if (d < 0.012) {
              fingerGlint = Math.max(fingerGlint, 1 - d / 0.012);
            }
          }
        }
      }

      // Hair = dark pixels outside face oval and outside body polygons
      const isHair = !inFace && !inBody && !inHand && lum < 0.44 && ny < 0.84;
      let hairFactor = 0;
      const strandId = smoothNoise(ny * 12 + nx * 2.5);
      if (isHair) {
        // Anchored smoothly at face/scalp root -> moves most at outer tips
        const rootRamp = clamp01((faceDist - 0.92) * 1.15);
        const strandMask = strandId > 0.34 ? strandId : 0.12;
        hairFactor = rootRamp * strandMask;
      }

      // Check soft silhouette boundary
      const isSoftEdge =
        (x > 0 && isBg[idx - 1]) ||
        (x < cols - 1 && isBg[idx + 1]) ||
        (y > 0 && isBg[idx - cols]) ||
        (y < rows - 1 && isBg[idx + cols]);

      // Check anatomical feature zones (eyes + brows, nose, mouth)
      let inEyeOrBrow = eyeIdx !== -1;
      if (!inEyeOrBrow) {
        for (let e = 0; e < eyes.length; e++) {
          const eye = eyes[e];
          const browDist = Math.hypot(
            (nx - eye.x) / (eye.rx * 1.4),
            (ny - (eye.y - eye.ry * 1.15)) / (eye.ry * 1.65)
          );
          if (browDist <= 1.05) {
            inEyeOrBrow = true;
            break;
          }
        }
      }
      const inNose =
        Math.hypot((nx - noseZone.cx) / noseZone.rx, (ny - noseZone.cy) / noseZone.ry) <= 1.0;
      const inMouth =
        Math.hypot((nx - mouthZone.cx) / mouthZone.rx, (ny - mouthZone.cy) / mouthZone.ry) <= 1.0;
      const isKeyFeature = inEyeOrBrow || inNose || inMouth;

      // Normalize luminance to foreground range + gamma + contrast + anatomical micro-contrast + Sobel accent
      const normLum = clamp01((lum - pLow) / lumSpan);
      const contrasted = clamp01((normLum - 0.5) * contrast + 0.5);
      const gammaLum = Math.pow(contrasted, gamma);
      const detail = lum - localLum[idx];
      const micro = lum - microLum[idx];
      const edgeMag = Math.hypot(gradX[idx], gradY[idx]);

      let featureBoost = 1.0;
      let microBoost = 0;
      if (inEyeOrBrow) {
        featureBoost = 1.65;
        microBoost = 1.35;
      } else if (inMouth) {
        featureBoost = 1.6;
        microBoost = 1.25;
      } else if (inNose) {
        featureBoost = 1.5;
        microBoost = 1.05;
      } else if (inFace) {
        featureBoost = 1.18;
      }

      const finalLum = clamp01(
        gammaLum +
          detail * localDetail * featureBoost +
          micro * microBoost +
          (isHair ? 0 : -edgeMag * edgeSharpen * (isKeyFeature ? 0.42 : 0.25))
      );

      const charIdx = Math.min(maxIdx, Math.max(0, Math.round(finalLum * maxIdx)));
      let ch = charset[charIdx];

      if (fingerGlint > 0.65) {
        ch = '0';
      } else if (eyeIdx !== -1 && lum > 0.88 && normLum > 0.82) {
        // Preserve eye catchlights
        ch = '0';
      } else if (isHair && finalLum < 0.3 && edgeMag > 0.24) {
        ch = pickDirectionalStroke(gradX[idx], gradY[idx]);
      } else if (inMouth && Math.abs(gradY[idx]) > 0.28 && Math.abs(gradY[idx]) > Math.abs(gradX[idx]) * 1.2) {
        // Crisp horizontal lip parting & cupid's bow
        ch = finalLum < 0.32 ? '=' : '-';
      } else if (inEyeOrBrow && edgeMag > 0.26 && finalLum < 0.42) {
        // Crisp eyelashes, eyelids & eyebrows
        ch = pickDirectionalStroke(gradX[idx], gradY[idx]);
      } else if (inNose && edgeMag > 0.3 && finalLum < 0.45) {
        // Crisp nose bridge & nostril contours
        ch = pickDirectionalStroke(gradX[idx], gradY[idx]);
      } else if (inFace && eyeIdx === -1 && edgeMag > 0.48 && finalLum < 0.38) {
        // Jawline & secondary facial contours
        ch = pickDirectionalStroke(gradX[idx], gradY[idx]);
      }

      if (ch === ' ' && eyeIdx === -1) continue;

      cells.push({
        x,
        y,
        nx,
        ny,
        r: rArr[idx],
        g: gArr[idx],
        b: bArr[idx],
        lum: finalLum,
        char: ch === ' ' ? '.' : ch,
        alpha: (isSoftEdge ? 0.72 : 1) * feather,
        kind:
          eyeIdx !== -1 ? 'eye' : isHair ? 'hair' : inBody ? 'body' : inHand ? 'hand' : 'skin',
        eyeIdx,
        hairFactor,
        strandId,
        seed: hash2D(x, y),
        faceDist,
        fingerGlint,
        edgeMag,
      });
    }
  }

  // Generate ambient dust motes
  const dust = Array.from({ length: 42 }, (_, i) => ({
    x: hash2D(i, 1.3),
    y: hash2D(i, 4.7),
    vx: 0.008 + hash2D(i, 9.1) * 0.014,
    vy: -0.004 - hash2D(i, 2.5) * 0.008,
    size: 1 + hash2D(i, 6.2) * 1.7,
    alpha: 0.14 + hash2D(i, 8.8) * 0.26,
  }));

  return {
    cols,
    rows,
    aspect: srcW / srcH,
    cells,
    dust,
    charSize,
    ramp: charset,
  };
}

/**
 * Renders one frame of the living ASCII portrait scene.
 */
export function renderLivingPortraitFrame({
  ctx,
  glowCanvas,
  width,
  height,
  grid,
  config,
  time,
  revealElapsed,
  revealSeconds,
  paperMode,
  useColor = false,
  glow = ENGINE_DEFAULTS.GLOW,
  widthScale = ENGINE_DEFAULTS.WIDTH_SCALE,
  pointer,
  ripples,
  reducedMotion,
}) {
  const bg = paperMode ? '#f7f7f5' : '#050505';
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (!grid) {
    ctx.restore();
    return;
  }

  const revealT = reducedMotion ? 1 : clamp01(revealElapsed / Math.max(0.4, revealSeconds));
  const easeReveal = 1 - Math.pow(1 - revealT, 3);
  const fadeAlpha = reducedMotion ? 1 : clamp01(revealElapsed / 0.55);

  // 1. Soft diagonal light beam
  if (!paperMode) {
    const beam = ctx.createLinearGradient(width * 0.15, 0, width * 0.72, height);
    beam.addColorStop(0, 'rgba(255, 255, 255, 0.065)');
    beam.addColorStop(0.45, 'rgba(255, 255, 255, 0.015)');
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, height);
  }

  // Drifting subtle ASCII backdrop chars
  const driftStep = 44;
  const backdropChars = '.:·-+';
  ctx.font = '500 11px "Cascadia Code", "JetBrains Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = paperMode ? 'rgba(0, 0, 0, 0.055)' : 'rgba(255, 255, 255, 0.065)';
  const driftX = reducedMotion ? 0 : (time * 8.5) % driftStep;
  const driftY = reducedMotion ? 0 : (time * 3.8) % driftStep;
  for (let by = -driftStep; by < height + driftStep; by += driftStep) {
    for (let bx = -driftStep; bx < width + driftStep; bx += driftStep) {
      const idx = Math.abs(Math.floor((bx + by) * 0.07)) % backdropChars.length;
      ctx.fillText(backdropChars[idx], bx + driftX, by + driftY);
    }
  }

  // 2. Fit portrait into viewport with configurable horizontal width scale
  const padY = height * 0.025;
  const availH = height - padY * 2;
  const availW = width * 0.96;
  let drawW = availH * grid.aspect * widthScale;
  let drawH = availH;
  if (drawW > availW) {
    drawW = availW;
    drawH = Math.min(availH, drawW / (grid.aspect * widthScale));
  }

  const originX = (width - drawW) / 2;
  const originY = (height - drawH) / 2;
  const cellW = drawW / grid.cols;
  const cellH = drawH / grid.rows;

  // Camera zoom-in on the eyes during reveal, pulling back to 1.0
  const eyeCenter =
    config.eyes && config.eyes.length === 2
      ? {
          x: (config.eyes[0].x + config.eyes[1].x) * 0.5,
          y: (config.eyes[0].y + config.eyes[1].y) * 0.5,
        }
      : { x: config.face?.cx ?? 0.5, y: config.face?.cy ?? 0.42 };

  const zoom = reducedMotion ? 1 : 1 + (1 - easeReveal) * 0.24;
  const focusX = originX + eyeCenter.x * drawW;
  const focusY = originY + eyeCenter.y * drawH;

  ctx.save();
  ctx.globalAlpha = fadeAlpha;
  ctx.translate(width / 2, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(
    -(focusX * (1 - easeReveal) + (width / 2) * easeReveal),
    -(focusY * (1 - easeReveal) + (height / 2) * easeReveal)
  );

  // Blink calculation
  const blinkCycle = time % 4.5;
  let blinkClose = 0;
  if (!reducedMotion && blinkCycle > 4.2 && blinkCycle < 4.46) {
    const p = (blinkCycle - 4.2) / 0.26;
    blinkClose = Math.sin(p * Math.PI);
  }

  // Smooth gaze target toward cursor
  const gazeX =
    pointer.active && !reducedMotion ? clamp01(pointer.x) * 2 - 1 : Math.sin(time * 0.68) * 0.22;
  const gazeY =
    pointer.active && !reducedMotion ? clamp01(pointer.y) * 2 - 1 : Math.cos(time * 0.48) * 0.1;

  // Wind direction vector
  const windX = config.wind?.x ?? 1;
  const windY = config.wind?.y ?? -0.2;
  const windLen = Math.hypot(windX, windY) || 1;
  const wdx = windX / windLen;
  const wdy = windY / windLen;
  const gust = reducedMotion
    ? 0
    : 0.42 + 0.58 * (Math.sin(time * 1.05) * 0.5 + Math.sin(time * 2.1 + 1.3) * 0.32 + 0.28);

  // Breathing wave
  const breath = reducedMotion ? 0 : Math.sin(time * 1.42);

  // Crisp monospace font matched precisely to cell height
  const fontSize = Math.max(6.5, Math.min(20, cellH * 1.06));
  ctx.font = `600 ${fontSize.toFixed(1)}px "Cascadia Code", "JetBrains Mono", Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft cursor spotlight
  if (pointer.active && !paperMode) {
    const spotX = pointer.x * width;
    const spotY = pointer.y * height;
    const spot = ctx.createRadialGradient(spotX, spotY, 8, spotX, spotY, 210);
    spot.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
    spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, width, height);
  }

  const cells = grid.cells;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];

    // Decoding reveal spreads outward from the face
    const revealDelay = c.faceDist * 0.32 + c.seed * 0.22;
    const cellReveal = reducedMotion ? 1 : clamp01((revealT * 1.45 - revealDelay) / 0.38);
    if (cellReveal <= 0.01) continue;

    let px = originX + (c.x + 0.5) * cellW;
    let py = originY + (c.y + 0.5) * cellH;
    let ch = c.char;
    const alpha = c.alpha * cellReveal;
    let brightBoost = 0;

    // Breathing on lower body (anchored cleanly below chin/neck)
    if (!reducedMotion && c.ny > 0.6) {
      const weight = Math.pow((c.ny - 0.6) / 0.4, 1.15);
      py -= breath * weight * cellH * 0.46;
      px += (c.nx - 0.5) * breath * weight * cellW * 0.5;
      px += Math.sin(time * 0.72) * weight * cellW * 0.22;
    }

    // Coherent root-anchored wind-blown hair strands
    if (!reducedMotion && c.hairFactor > 0.04) {
      const phase = time * (2.0 + c.strandId * 1.3) + c.ny * 8.5 + c.nx * 3.2;
      const strandWave = Math.sin(phase) * 0.68 + Math.sin(phase * 1.85 + 0.9) * 0.32;
      const push = (0.3 + strandWave * 0.7) * gust * c.hairFactor;
      px += wdx * push * cellW * 1.28;
      py += wdy * push * cellH * 0.78;
    }

    // Natural eye tracking (shifts iris smoothly) & eyelid blinking
    if (c.eyeIdx !== -1 && config.eyes && config.eyes[c.eyeIdx]) {
      const eye = config.eyes[c.eyeIdx];
      const relX = (c.nx - eye.x) / eye.rx;
      const relY = (c.ny - eye.y) / eye.ry;

      if (blinkClose > 0.18) {
        const lidLine = 1 - blinkClose;
        if (Math.abs(relY) > lidLine * 0.92) {
          ch = '-';
          brightBoost -= 0.16;
        }
      } else if (c.lum < 0.48 && Math.abs(relX) < 0.68 && Math.abs(relY) < 0.72) {
        // Gently shift only the inner iris/pupil characters toward cursor (keeps lashes sharp)
        px += gazeX * cellW * 0.5 * (1 - Math.abs(relX) * 0.5);
        py += gazeY * cellH * 0.2 * (1 - Math.abs(relY) * 0.5);
        brightBoost += 0.1;
      }
    }

    // Finger glint shimmer
    if (c.fingerGlint > 0.4) {
      brightBoost += c.fingerGlint * 0.26 * (0.6 + 0.4 * Math.sin(time * 3 + c.nx * 14));
    }

    // Cursor proximity ripple
    if (pointer.active && !reducedMotion) {
      const mx = pointer.x * width;
      const my = pointer.y * height;
      const dx = px - mx;
      const dy = py - my;
      const dist = Math.hypot(dx, dy);
      if (dist < 105 && dist > 0.5) {
        const force = (1 - dist / 105) * 4.8;
        px += (dx / dist) * force;
        py += (dy / dist) * force;
        brightBoost += (1 - dist / 105) * 0.18;
      }
    }

    // Click shockwave ripples
    if (!reducedMotion && ripples.length > 0) {
      for (let ri = 0; ri < ripples.length; ri++) {
        const rp = ripples[ri];
        const age = time - rp.start;
        if (age < 0 || age > 1.8) continue;
        const radius = age * 280;
        const dx = px - rp.x * width;
        const dy = py - rp.y * height;
        const dist = Math.hypot(dx, dy);
        const band = Math.abs(dist - radius);
        if (band < 36 && dist > 0.5) {
          const wave = Math.sin(((dist - radius) / 36) * Math.PI) * (1 - age / 1.8);
          px += (dx / dist) * wave * 8;
          py += (dy / dist) * wave * 8;
          brightBoost += Math.abs(wave) * 0.3;
        }
      }
    }

    // Subtle shimmer
    const shimmer = reducedMotion ? 0 : Math.sin(time * 2.2 + c.seed * 40) * 0.032;

    // Decoding scramble characters before settling
    if (cellReveal < 0.88 && !reducedMotion) {
      const scIdx = Math.floor((c.seed * 97 + time * 26) % SCRAMBLE_CHARS.length);
      ch = SCRAMBLE_CHARS[scIdx];
      brightBoost += (1 - cellReveal) * 0.4;
    }

    if (paperMode) {
      // Crisp black/charcoal ink on white paper (B&W template)
      const ink = Math.round(clamp01(0.08 + (1 - c.lum) * 0.16 - brightBoost * 0.1) * 255);
      const tone = useColor
        ? `rgba(${Math.round(clamp01((c.r / 255) * (0.78 - brightBoost * 0.25)) * 255)},${Math.round(clamp01((c.g / 255) * (0.78 - brightBoost * 0.25)) * 255)},${Math.round(clamp01((c.b / 255) * (0.78 - brightBoost * 0.25)) * 255)},${clamp01(alpha * 0.96)})`
        : `rgba(${ink},${ink},${ink},${clamp01(alpha * (0.35 + c.lum * 0.65))})`;
      ctx.fillStyle = tone;
    } else if (useColor) {
      // Color-accurate dark-mode lift
      const baseLift = 1.0 + brightBoost + shimmer;
      const rr = Math.min(255, Math.round(Math.pow(c.r / 255, 0.92) * 255 * baseLift));
      const gg = Math.min(255, Math.round(Math.pow(c.g / 255, 0.92) * 255 * baseLift));
      const bb = Math.min(255, Math.round(Math.pow(c.b / 255, 0.92) * 255 * baseLift));
      ctx.fillStyle = `rgba(${rr},${gg},${bb},${clamp01(alpha)})`;
    } else {
      // Monochrome white/silver on deep black (B&W template)
      const shade = clamp01(Math.pow(c.lum, 0.88) * 0.9 + 0.12 + brightBoost + shimmer);
      const v = Math.min(255, Math.round(shade * 255));
      ctx.fillStyle = `rgba(${v},${v},${v},${clamp01(alpha)})`;
    }

    ctx.fillText(ch, px, py);
  }

  ctx.restore();

  // 3. Crisp soft glow pass (toned via user setting so facial features stay razor sharp)
  if (!paperMode && glowCanvas && glow > 0.01) {
    const gw = Math.max(120, Math.floor(width * 0.35));
    const gh = Math.max(120, Math.floor(height * 0.35));
    if (glowCanvas.width !== gw || glowCanvas.height !== gh) {
      glowCanvas.width = gw;
      glowCanvas.height = gh;
    }
    const gCtx = glowCanvas.getContext('2d');
    gCtx.clearRect(0, 0, gw, gh);
    gCtx.filter = 'blur(6px)';
    gCtx.drawImage(ctx.canvas, 0, 0, gw, gh);
    gCtx.filter = 'none';

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = glow;
    ctx.drawImage(glowCanvas, 0, 0, width, height);
    ctx.restore();
  }

  // 4. Floating dust particles
  if (!reducedMotion) {
    ctx.fillStyle = paperMode ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.36)';
    for (let i = 0; i < grid.dust.length; i++) {
      const d = grid.dust[i];
      const dx = ((d.x + time * d.vx) % 1) * width;
      const dy = ((((d.y + time * d.vy) % 1) + 1) % 1) * height;
      ctx.globalAlpha = d.alpha * fadeAlpha;
      ctx.beginPath();
      ctx.arc(dx, dy, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 5. Soft vignette around edges
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.36,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.74
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, paperMode ? 'rgba(120,108,92,0.16)' : 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

/**
 * Draws the source photo + green debug shapes for `eyes`, `face`, `wind`, `body`, `hand`, and `fingers`.
 * Returns the drawn image rect for accurate calibration click mapping.
 */
export function drawDebugOverlay({
  ctx,
  width,
  height,
  source,
  config,
  paperMode,
  widthScale = ENGINE_DEFAULTS.WIDTH_SCALE,
}) {
  ctx.save();
  ctx.fillStyle = paperMode ? '#f7f5f0' : '#050608';
  ctx.fillRect(0, 0, width, height);

  if (!source) {
    ctx.restore();
    return null;
  }

  const srcW = source.naturalWidth || source.width;
  const srcH = source.naturalHeight || source.height;
  const aspect = srcW / srcH;

  const padY = height * 0.025;
  const availH = height - padY * 2;
  const availW = width * 0.96;
  let drawW = availH * aspect * widthScale;
  let drawH = availH;
  if (drawW > availW) {
    drawW = availW;
    drawH = Math.min(availH, drawW / (aspect * widthScale));
  }
  const ox = (width - drawW) / 2;
  const oy = (height - drawH) / 2;

  ctx.globalAlpha = 0.88;
  ctx.drawImage(source, ox, oy, drawW, drawH);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = '#39ff88';
  ctx.fillStyle = 'rgba(57, 255, 136, 0.12)';
  ctx.lineWidth = 2;

  if (config.face) {
    ctx.beginPath();
    ctx.ellipse(
      ox + config.face.cx * drawW,
      oy + config.face.cy * drawH,
      config.face.rx * drawW,
      config.face.ry * drawH,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
  }

  if (config.eyes) {
    config.eyes.forEach((eye, idx) => {
      ctx.beginPath();
      ctx.ellipse(
        ox + eye.x * drawW,
        oy + eye.y * drawH,
        eye.rx * drawW,
        eye.ry * drawH,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox + eye.x * drawW, oy + eye.y * drawH, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#39ff88';
      ctx.fill();
      ctx.font = '600 12px Consolas, monospace';
      ctx.fillText(idx === 0 ? 'L eye' : 'R eye', ox + eye.x * drawW + 8, oy + eye.y * drawH - 8);
    });
  }

  if (config.body) {
    ctx.setLineDash([6, 4]);
    config.body.forEach((poly) => {
      if (poly.length < 2) return;
      ctx.beginPath();
      poly.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(ox + px * drawW, oy + py * drawH);
        else ctx.lineTo(ox + px * drawW, oy + py * drawH);
      });
      ctx.closePath();
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  if (config.hand && config.hand.length >= 2) {
    ctx.beginPath();
    config.hand.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(ox + px * drawW, oy + py * drawH);
      else ctx.lineTo(ox + px * drawW, oy + py * drawH);
    });
    ctx.closePath();
    ctx.stroke();
  }

  if (config.fingers) {
    config.fingers.forEach((line) => {
      ctx.beginPath();
      line.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(ox + px * drawW, oy + py * drawH);
        else ctx.lineTo(ox + px * drawW, oy + py * drawH);
      });
      ctx.stroke();
    });
  }

  if (config.wind) {
    const ax = ox + drawW - 60;
    const ay = oy + 46;
    const len = 36;
    const wl = Math.hypot(config.wind.x, config.wind.y) || 1;
    const tx = ax + (config.wind.x / wl) * len;
    const ty = ay + (config.wind.y / wl) * len;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.font = '600 12px Consolas, monospace';
    ctx.fillStyle = '#39ff88';
    ctx.fillText('wind', ax - 14, ay - 12);
  }

  ctx.restore();
  return { x: ox, y: oy, w: drawW, h: drawH };
}
