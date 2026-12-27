import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PORTRAIT_CONFIG,
  ENGINE_DEFAULTS,
  RAMP_PRESETS,
  buildConfigFromCalibration,
  formatConfigSnippet,
} from './config/portraitConfig.js';
import {
  analyzePortraitGrid,
  createDemoPortraitCanvas,
  drawDebugOverlay,
  renderLivingPortraitFrame,
} from './utils/asciiEngine.js';
import CropModal from './components/CropModal.jsx';

const CALIBRATION_PROMPTS = [
  'Click the eye on the LEFT of the screen',
  'Click the eye on the RIGHT of the screen',
  'Click the bottom of the CHIN',
];

export default function App() {
  const canvasRef = useRef(null);
  const glowCanvasRef = useRef(null);
  const sourceRef = useRef(null);
  const gridRef = useRef(null);
  const debugRectRef = useRef(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, active: false });
  const ripplesRef = useRef([]);
  const timeRef = useRef(0);
  const revealStartRef = useRef(0);
  const lastFrameRef = useRef(0);

  const [config, setConfig] = useState(DEFAULT_PORTRAIT_CONFIG);
  const [charSize, setCharSize] = useState(ENGINE_DEFAULTS.CHAR_SIZE);
  const [ramp, setRamp] = useState(ENGINE_DEFAULTS.RAMP);
  const [revealSeconds, setRevealSeconds] = useState(ENGINE_DEFAULTS.REVEAL_SECONDS);
  const [gamma, setGamma] = useState(ENGINE_DEFAULTS.GAMMA);
  const [contrast, setContrast] = useState(ENGINE_DEFAULTS.CONTRAST);
  const [localDetail, setLocalDetail] = useState(ENGINE_DEFAULTS.LOCAL_DETAIL);
  const [edgeSharpen, setEdgeSharpen] = useState(ENGINE_DEFAULTS.EDGE_SHARPEN);
  const [bgTolerance, setBgTolerance] = useState(ENGINE_DEFAULTS.BG_TOLERANCE);
  const [glow, setGlow] = useState(ENGINE_DEFAULTS.GLOW);
  const [widthScale, setWidthScale] = useState(ENGINE_DEFAULTS.WIDTH_SCALE);
  const [paperMode, setPaperMode] = useState(false);
  const [useColor, setUseColor] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [photoLabel, setPhotoLabel] = useState('GNK Portrait');
  const [pendingCrop, setPendingCrop] = useState(null); // { source, fileName }

  // Calibration workflow (`C` key)
  const [calibrating, setCalibrating] = useState(false);
  const [calibPoints, setCalibPoints] = useState([]);
  const [calibSnippet, setCalibSnippet] = useState('');

  const [toast, setToast] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);

  const showToast = useCallback((msg, duration = 2600) => {
    setToast(msg);
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(() => setToast(''), duration);
  }, []);

  // Respect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const rebuildGrid = useCallback(
    (source, nextConfig, nextCharSize, nextRamp, nextTuning) => {
      if (!source) return;
      gridRef.current = analyzePortraitGrid(source, nextConfig, nextCharSize, nextRamp, nextTuning);
    },
    []
  );

  // Initialize with demo portrait on first load
  useEffect(() => {
    const demo = createDemoPortraitCanvas();
    sourceRef.current = demo;
    glowCanvasRef.current = document.createElement('canvas');
    rebuildGrid(demo, config, charSize, ramp, {
      gamma,
      contrast,
      localDetail,
      edgeSharpen,
      bgTolerance,
    });
    revealStartRef.current = timeRef.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild grid whenever config or accuracy settings change
  useEffect(() => {
    if (sourceRef.current) {
      rebuildGrid(sourceRef.current, config, charSize, ramp, {
        gamma,
        contrast,
        localDetail,
        edgeSharpen,
        bgTolerance,
      });
    }
  }, [config, charSize, ramp, gamma, contrast, localDetail, edgeSharpen, bgTolerance, rebuildGrid]);

  const replayReveal = useCallback(() => {
    revealStartRef.current = timeRef.current;
    showToast('Replaying reveal');
  }, [showToast]);

  const savePng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `ascii-portrait-${Date.now()}.png`;
    a.click();
    showToast('Saved PNG frame');
  }, [showToast]);

  const startCalibration = useCallback(() => {
    setCalibrating(true);
    setCalibPoints([]);
    setCalibSnippet('');
    setDebugMode(true);
    showToast('Calibration: click left eye, right eye, then chin', 3200);
  }, [showToast]);

  const applyPhotoSource = useCallback(
    (source, label) => {
      if (
        !source ||
        !(source.naturalWidth || source.width) ||
        !(source.naturalHeight || source.height)
      ) {
        showToast('Could not decode image dimensions. Try another photo.');
        return;
      }
      sourceRef.current = source;
      setPhotoLabel(label);
      setPendingCrop(null);
      setCalibrating(false);
      setCalibPoints([]);
      setDebugMode(false);
      rebuildGrid(source, config, charSize, ramp, {
        gamma,
        contrast,
        localDetail,
        edgeSharpen,
        bgTolerance,
      });
      revealStartRef.current = timeRef.current;
      showToast('Loaded photo — press C to align eyes & chin', 3600);
    },
    [bgTolerance, charSize, config, contrast, edgeSharpen, gamma, localDetail, ramp, rebuildGrid, showToast]
  );

  const loadPhotoFile = useCallback(
    async (file) => {
      if (!file) return;

      const ext = (file.name || '').split('.').pop().toLowerCase();

      const openCropper = (source) => {
        if (
          !source ||
          !(source.naturalWidth || source.width) ||
          !(source.naturalHeight || source.height)
        ) {
          showToast('Could not decode image dimensions. Try another photo.');
          return;
        }
        setPendingCrop({ source, fileName: file.name });
      };

      // Try object URL + Image first (most universal for JPG/JPEG/PNG/WebP/GIF)
      const tryObjectUrl = () =>
        new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('image-load-failed'));
          };
          img.src = url;
        });

      // Prefer createImageBitmap (respects mobile EXIF orientation)
      if (typeof createImageBitmap === 'function' && ext !== 'svg') {
        try {
          const bitmap = await createImageBitmap(file, {
            imageOrientation: 'from-image',
          });
          openCropper(bitmap);
          return;
        } catch {
          // Fall through to Image loader
        }
      }

      try {
        const img = await tryObjectUrl();
        openCropper(img);
      } catch {
        // Final fallback: FileReader data URL
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => openCropper(img);
          img.onerror = () => {
            showToast(
              ext === 'heic' || ext === 'heif'
                ? 'This browser cannot decode HEIC — try JPG, PNG, or WebP'
                : 'Could not read this photo file. Try another image format.',
              3600
            );
          };
          img.src = reader.result;
        };
        reader.onerror = () => showToast('Could not read file from disk.');
        reader.readAsDataURL(file);
      }
    },
    [showToast]
  );

  const handleLoadDemo = () => {
    const demo = createDemoPortraitCanvas();
    sourceRef.current = demo;
    setPhotoLabel('GNK Portrait');
    setConfig(DEFAULT_PORTRAIT_CONFIG);
    setCalibrating(false);
    setCalibPoints([]);
    setDebugMode(false);
    rebuildGrid(demo, DEFAULT_PORTRAIT_CONFIG, charSize, ramp, {
      gamma,
      contrast,
      localDetail,
      edgeSharpen,
      bgTolerance,
    });
    revealStartRef.current = timeRef.current;
    showToast('Loaded GNK portrait');
  };

  const handleResetDefaults = () => {
    setCharSize(ENGINE_DEFAULTS.CHAR_SIZE);
    setRamp(ENGINE_DEFAULTS.RAMP);
    setRevealSeconds(ENGINE_DEFAULTS.REVEAL_SECONDS);
    setGamma(ENGINE_DEFAULTS.GAMMA);
    setContrast(ENGINE_DEFAULTS.CONTRAST);
    setLocalDetail(ENGINE_DEFAULTS.LOCAL_DETAIL);
    setEdgeSharpen(ENGINE_DEFAULTS.EDGE_SHARPEN);
    setBgTolerance(ENGINE_DEFAULTS.BG_TOLERANCE);
    setGlow(ENGINE_DEFAULTS.GLOW);
    setWidthScale(ENGINE_DEFAULTS.WIDTH_SCALE);
    setConfig((prev) => ({ ...prev, wind: DEFAULT_PORTRAIT_CONFIG.wind }));
    showToast('Reset all settings to defaults');
  };

  const handleCopyFullConfig = async () => {
    const payload = {
      ...config,
      CHAR_SIZE: charSize,
      RAMP: ramp,
      REVEAL_SECONDS: revealSeconds,
      GAMMA: gamma,
      CONTRAST: contrast,
      LOCAL_DETAIL: localDetail,
      EDGE_SHARPEN: edgeSharpen,
      BG_TOLERANCE: bgTolerance,
      GLOW: glow,
      WIDTH_SCALE: widthScale,
      PALETTE: useColor ? 'color' : 'bw',
      MODE: paperMode ? 'paper' : 'dark',
    };
    const text = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied all settings JSON');
    } catch {
      showToast('Clipboard copy failed');
    }
  };

  // Keyboard shortcuts matching README: C, D, T, S, R, Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      if (key === 'c') {
        startCalibration();
      } else if (key === 'd') {
        setCalibrating(false);
        setDebugMode((d) => {
          showToast(!d ? 'Debug overlay ON (green shapes)' : 'Debug overlay OFF');
          return !d;
        });
      } else if (key === 't') {
        setPaperMode((p) => {
          showToast(!p ? 'Paper mode (ink on white)' : 'Dark mode (glow on black)');
          return !p;
        });
      } else if (key === 's') {
        savePng();
      } else if (key === 'r') {
        replayReveal();
      } else if (key === 'escape') {
        setCalibrating(false);
        setDebugMode(false);
        setShowSettings(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [replayReveal, savePng, showToast, startCalibration]);

  // Main animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    let rafId;
    lastFrameRef.current = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;
      timeRef.current += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(320, Math.floor(rect.width * dpr));
      const targetH = Math.max(240, Math.floor(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Prune expired click ripples
      if (ripplesRef.current.length > 0) {
        ripplesRef.current = ripplesRef.current.filter((rp) => timeRef.current - rp.start < 2.0);
      }

      if (debugMode || calibrating) {
        debugRectRef.current = drawDebugOverlay({
          ctx,
          width: targetW,
          height: targetH,
          source: sourceRef.current,
          config,
          paperMode,
          widthScale,
        });

        // Draw numbered markers for calibration clicks
        if (calibrating && debugRectRef.current && calibPoints.length > 0) {
          const dr = debugRectRef.current;
          ctx.save();
          calibPoints.forEach((pt, i) => {
            const x = dr.x + pt.x * dr.w;
            const y = dr.y + pt.y * dr.h;
            ctx.beginPath();
            ctx.arc(x, y, 6 * dpr, 0, Math.PI * 2);
            ctx.fillStyle = '#39ff88';
            ctx.fill();
            ctx.font = `700 ${12 * dpr}px Consolas, monospace`;
            ctx.fillText(String(i + 1), x + 9 * dpr, y - 6 * dpr);
          });
          ctx.restore();
        }
      } else {
        renderLivingPortraitFrame({
          ctx,
          glowCanvas: glowCanvasRef.current,
          width: targetW,
          height: targetH,
          grid: gridRef.current,
          config,
          time: timeRef.current,
          revealElapsed: timeRef.current - revealStartRef.current,
          revealSeconds,
          paperMode,
          useColor,
          glow,
          widthScale,
          pointer: pointerRef.current,
          ripples: ripplesRef.current,
          reducedMotion,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [calibPoints, calibrating, config, debugMode, glow, widthScale, paperMode, useColor, reducedMotion, revealSeconds]);

  const handleCanvasPointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      active: true,
    };
  };

  const handleCanvasPointerLeave = () => {
    pointerRef.current.active = false;
  };

  const handleCanvasClick = async (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (calibrating && debugRectRef.current) {
      const cx = (e.clientX - rect.left) * dpr;
      const cy = (e.clientY - rect.top) * dpr;
      const dr = debugRectRef.current;
      const nx = Math.max(0, Math.min(1, (cx - dr.x) / dr.w));
      const ny = Math.max(0, Math.min(1, (cy - dr.y) / dr.h));

      const nextPts = [...calibPoints, { x: nx, y: ny }];
      if (nextPts.length < 3) {
        setCalibPoints(nextPts);
      } else {
        const result = buildConfigFromCalibration(nextPts[0], nextPts[1], nextPts[2]);
        const updated = {
          ...config,
          eyes: result.eyes,
          face: result.face,
        };
        setConfig(updated);
        const snippet = formatConfigSnippet(result.eyes, result.face);
        setCalibSnippet(snippet);
        setCalibrating(false);
        setCalibPoints([]);
        setDebugMode(false);
        revealStartRef.current = timeRef.current;

        try {
          await navigator.clipboard.writeText(snippet);
          showToast('Aligned! Settings copied to clipboard.', 3400);
        } catch {
          showToast('Aligned! Eyes & chin updated.', 3000);
        }
      }
      return;
    }

    // Add interactive ripple at click position
    ripplesRef.current.push({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      start: timeRef.current,
    });
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadPhotoFile(file);
  };

  return (
    <div
      className={`scene ${paperMode ? 'paper' : 'dark'} ${isDragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        className={`portrait-canvas ${calibrating ? 'crosshair' : ''}`}
        onPointerMove={handleCanvasPointerMove}
        onPointerLeave={handleCanvasPointerLeave}
        onClick={handleCanvasClick}
      />

      {!paperMode && <div className="film-grain" aria-hidden="true" />}

      {/* Minimal borderless HUD */}
      <div className="hud-top-left">
        <span className="hud-title">Animated ASCII Portrait</span>
        <span className="hud-sub">{photoLabel}</span>
      </div>

      <div className="hud-top-right">
        <label className="hud-btn primary">
          Choose photo
          <input
            type="file"
            accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.gif,.bmp,.svg,.avif,.heic,.heif,.tif,.tiff,.ico"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadPhotoFile(file);
              e.target.value = '';
            }}
          />
        </label>
        <button className="hud-btn" onClick={handleLoadDemo}>
          Demo
        </button>
        <button
          className={`hud-btn ${showSettings ? 'active' : ''}`}
          onClick={() => setShowSettings((s) => !s)}
        >
          Tune
        </button>
      </div>

      {/* Bottom shortcut strip */}
      <div className="hud-bottom">
        <button
          className={`key-pill ${calibrating ? 'active' : ''}`}
          onClick={startCalibration}
          title="Click eyes and chin"
        >
          <kbd>C</kbd> Calibrate
        </button>
        <button
          className={`key-pill ${debugMode ? 'active' : ''}`}
          onClick={() => {
            setCalibrating(false);
            setDebugMode((d) => !d);
          }}
        >
          <kbd>D</kbd> Debug
        </button>
        <button className="key-pill" onClick={() => setPaperMode((p) => !p)}>
          <kbd>T</kbd> {paperMode ? 'Dark' : 'Paper'}
        </button>
        <button className="key-pill" onClick={savePng}>
          <kbd>S</kbd> Save PNG
        </button>
        <button className="key-pill" onClick={replayReveal}>
          <kbd>R</kbd> Replay
        </button>
      </div>

      {/* Calibration prompt banner */}
      {calibrating && (
        <div className="calib-banner">
          Step {calibPoints.length + 1}/3: {CALIBRATION_PROMPTS[calibPoints.length]}
          <button
            className="banner-close"
            onClick={() => {
              setCalibrating(false);
              setCalibPoints([]);
              setDebugMode(false);
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Calibration snippet output */}
      {calibSnippet && !calibrating && (
        <div className="snippet-card">
          <div className="snippet-head">
            <span>Calibrated config (copied)</span>
            <button onClick={() => setCalibSnippet('')}>×</button>
          </div>
          <pre>{calibSnippet}</pre>
        </div>
      )}

      {/* Collapsible tuning drawer */}
      {showSettings && (
        <aside className="settings-drawer">
          <div className="drawer-header">
            <h2>Fine-tune Portrait</h2>
            <button onClick={() => setShowSettings(false)}>×</button>
          </div>

          <div className="drawer-section-label">Facial Detail & Accuracy</div>

          <label className="field">
            <div>
              <span>CHAR_SIZE</span>
              <span className="val">{charSize.toFixed(1)} px</span>
            </div>
            <input
              type="range"
              min="5.5"
              max="16"
              step="0.5"
              value={charSize}
              onChange={(e) => setCharSize(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>Contrast</span>
              <span className="val">{contrast.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.6"
              max="2.2"
              step="0.05"
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>Gamma</span>
              <span className="val">{gamma.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="1.6"
              step="0.05"
              value={gamma}
              onChange={(e) => setGamma(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>Local Detail (eyes/nose/lips)</span>
              <span className="val">{localDetail.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="2.5"
              step="0.05"
              value={localDetail}
              onChange={(e) => setLocalDetail(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>Edge Sharpen</span>
              <span className="val">{edgeSharpen.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={edgeSharpen}
              onChange={(e) => setEdgeSharpen(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>BG Tolerance</span>
              <span className="val">{bgTolerance}</span>
            </div>
            <input
              type="range"
              min="12"
              max="90"
              step="2"
              value={bgTolerance}
              onChange={(e) => setBgTolerance(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>Picture Width</span>
              <span className="val">{widthScale.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="2.0"
              step="0.05"
              value={widthScale}
              onChange={(e) => setWidthScale(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>Glow</span>
              <span className="val">{glow.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.6"
              step="0.02"
              value={glow}
              onChange={(e) => setGlow(Number(e.target.value))}
            />
          </label>

          <div className="drawer-section-label">Characters & Style</div>

          <div className="preset-row">
            {Object.entries(RAMP_PRESETS).map(([key, value]) => (
              <button
                key={key}
                type="button"
                className={`mini-chip ${ramp === value ? 'active' : ''}`}
                onClick={() => setRamp(value)}
              >
                {key}
              </button>
            ))}
          </div>

          <label className="field">
            <div>
              <span>RAMP (light → dense)</span>
            </div>
            <input
              type="text"
              className="text-input"
              value={ramp}
              onChange={(e) => setRamp(e.target.value)}
            />
          </label>

          <div className="toggle-pair">
            <button
              type="button"
              className={`hud-btn ${!useColor ? 'active' : ''}`}
              onClick={() => setUseColor((c) => !c)}
            >
              {useColor ? 'Color Photo' : 'Black & White'}
            </button>
            <button
              type="button"
              className={`hud-btn ${paperMode ? 'active' : ''}`}
              onClick={() => setPaperMode((p) => !p)}
            >
              {paperMode ? 'Paper' : 'Dark'}
            </button>
          </div>

          <div className="drawer-section-label">Motion & Wind</div>

          <label className="field">
            <div>
              <span>REVEAL_SECONDS</span>
              <span className="val">{revealSeconds.toFixed(1)} s</span>
            </div>
            <input
              type="range"
              min="1"
              max="6"
              step="0.2"
              value={revealSeconds}
              onChange={(e) => setRevealSeconds(Number(e.target.value))}
            />
          </label>

          <label className="field">
            <div>
              <span>Wind X</span>
              <span className="val">{config.wind.x.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="-1.5"
              max="1.5"
              step="0.1"
              value={config.wind.x}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  wind: { ...prev.wind, x: Number(e.target.value) },
                }))
              }
            />
          </label>

          <label className="field">
            <div>
              <span>Wind Y</span>
              <span className="val">{config.wind.y.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="-1"
              max="1"
              step="0.1"
              value={config.wind.y}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  wind: { ...prev.wind, y: Number(e.target.value) },
                }))
              }
            />
          </label>

          <div className="drawer-actions">
            <button type="button" className="hud-btn" onClick={handleResetDefaults}>
              Reset
            </button>
            <button type="button" className="hud-btn primary" onClick={handleCopyFullConfig}>
              Copy Config
            </button>
          </div>

          <p className="drawer-note">
            Your photo never leaves your computer. Press <strong>C</strong> to click your eyes and
            chin, or <strong>D</strong> to view all green shape guides.
          </p>
        </aside>
      )}

      {isDragging && (
        <div className="drop-overlay">
          <span>Drop any photo to turn it into a living ASCII portrait</span>
        </div>
      )}

      {pendingCrop && (
        <CropModal
          source={pendingCrop.source}
          fileName={pendingCrop.fileName}
          onApply={(croppedCanvas) => applyPhotoSource(croppedCanvas, pendingCrop.fileName)}
          onSkip={() => applyPhotoSource(pendingCrop.source, pendingCrop.fileName)}
          onCancel={() => setPendingCrop(null)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
