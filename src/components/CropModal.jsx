import { useEffect, useRef, useState } from 'react';

const ASPECT_OPTIONS = [
  { id: 'free', label: 'Free', ratio: null },
  { id: 'portrait', label: '4:5', ratio: 4 / 5 },
  { id: 'threeFour', label: '3:4', ratio: 3 / 4 },
  { id: 'square', label: '1:1', ratio: 1 },
  { id: 'wide', label: '16:9', ratio: 16 / 9 },
];

const MIN_BOX = 0.12; // Minimum crop width/height as fraction of image

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export default function CropModal({ source, fileName, onApply, onSkip, onCancel }) {
  const stageRef = useRef(null);
  const dragRef = useRef(null);

  const srcW = source.naturalWidth || source.width;
  const srcH = source.naturalHeight || source.height;
  const imgAspect = srcW / srcH;

  // Normalized crop rectangle [0..1] relative to the source image
  const [box, setBox] = useState({ x: 0.08, y: 0.06, w: 0.84, h: 0.88 });
  const [aspectId, setAspectId] = useState('free');

  // Generate preview data URL once for clean <img> rendering inside modal
  const [previewUrl, setPreviewUrl] = useState('');
  useEffect(() => {
    const off = document.createElement('canvas');
    const maxPreview = 1100;
    const scale = Math.min(1, maxPreview / Math.max(srcW, srcH));
    off.width = Math.max(1, Math.round(srcW * scale));
    off.height = Math.max(1, Math.round(srcH * scale));
    const ctx = off.getContext('2d');
    ctx.drawImage(source, 0, 0, off.width, off.height);
    const url = off.toDataURL('image/jpeg', 0.92);
    setPreviewUrl(url);
  }, [source, srcW, srcH]);

  const applyAspectPreset = (opt) => {
    setAspectId(opt.id);
    if (!opt.ratio) return;
    // Compute largest centered crop matching opt.ratio (pixel aspect)
    const targetNormRatio = opt.ratio / imgAspect;
    let w = 0.86;
    let h = w / targetNormRatio;
    if (h > 0.88) {
      h = 0.88;
      w = h * targetNormRatio;
    }
    w = Math.min(1, Math.max(MIN_BOX, w));
    h = Math.min(1, Math.max(MIN_BOX, h));
    setBox({
      x: (1 - w) / 2,
      y: (1 - h) / 2,
      w,
      h,
    });
  };

  const handlePointerDown = (e, mode) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startBox: { ...box },
      rectW: rect.width,
      rectH: rect.height,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startX) / drag.rectW;
    const dy = (e.clientY - drag.startY) / drag.rectH;
    const s = drag.startBox;
    const activeOpt = ASPECT_OPTIONS.find((a) => a.id === aspectId);
    const normRatio = activeOpt?.ratio ? activeOpt.ratio / imgAspect : null;

    if (drag.mode === 'move') {
      setBox({
        ...s,
        x: clamp(s.x + dx, 0, 1 - s.w),
        y: clamp(s.y + dy, 0, 1 - s.h),
      });
      return;
    }

    let nx = s.x;
    let ny = s.y;
    let nw = s.w;
    let nh = s.h;

    if (drag.mode.includes('e')) {
      nw = clamp(s.w + dx, MIN_BOX, 1 - s.x);
    }
    if (drag.mode.includes('s')) {
      nh = clamp(s.h + dy, MIN_BOX, 1 - s.y);
    }
    if (drag.mode.includes('w')) {
      const right = s.x + s.w;
      nx = clamp(s.x + dx, 0, right - MIN_BOX);
      nw = right - nx;
    }
    if (drag.mode.includes('n')) {
      const bottom = s.y + s.h;
      ny = clamp(s.y + dy, 0, bottom - MIN_BOX);
      nh = bottom - ny;
    }

    if (normRatio) {
      // Lock aspect ratio during resize
      if (drag.mode.includes('e') || drag.mode.includes('w')) {
        const targetH = nw / normRatio;
        if (ny + targetH <= 1 && targetH >= MIN_BOX) {
          nh = targetH;
        } else {
          nh = clamp(targetH, MIN_BOX, 1 - ny);
          nw = clamp(nh * normRatio, MIN_BOX, 1 - nx);
        }
      } else {
        const targetW = nh * normRatio;
        if (nx + targetW <= 1 && targetW >= MIN_BOX) {
          nw = targetW;
        } else {
          nw = clamp(targetW, MIN_BOX, 1 - nx);
          nh = clamp(nw / normRatio, MIN_BOX, 1 - ny);
        }
      }
    }

    setBox({ x: nx, y: ny, w: nw, h: nh });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleConfirm = () => {
    const sx = Math.round(box.x * srcW);
    const sy = Math.round(box.y * srcH);
    const sw = Math.max(16, Math.round(box.w * srcW));
    const sh = Math.max(16, Math.round(box.h * srcH));

    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    const ctx = out.getContext('2d');
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
    onApply(out);
  };

  return (
    <div
      className="crop-backdrop"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="crop-modal">
        <div className="crop-header">
          <div>
            <h2>Crop Portrait</h2>
            <p className="crop-sub">{fileName}</p>
          </div>
          <button type="button" className="crop-x" onClick={onCancel} aria-label="Close">
            ×
          </button>
        </div>

        <div className="crop-aspect-row">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`mini-chip ${aspectId === opt.id ? 'active' : ''}`}
              onClick={() => applyAspectPreset(opt)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="crop-stage-wrap">
          <div
            ref={stageRef}
            className="crop-stage"
            style={{ aspectRatio: `${srcW} / ${srcH}` }}
          >
            {previewUrl && (
              <img src={previewUrl} alt="Crop preview" draggable={false} className="crop-img" />
            )}

            <div
              className="crop-box"
              style={{
                left: `${box.x * 100}%`,
                top: `${box.y * 100}%`,
                width: `${box.w * 100}%`,
                height: `${box.h * 100}%`,
              }}
              onPointerDown={(e) => handlePointerDown(e, 'move')}
            >
              <span className="crop-grid-line h1" />
              <span className="crop-grid-line h2" />
              <span className="crop-grid-line v1" />
              <span className="crop-grid-line v2" />
              <span
                className="crop-handle nw"
                onPointerDown={(e) => handlePointerDown(e, 'nw')}
              />
              <span
                className="crop-handle ne"
                onPointerDown={(e) => handlePointerDown(e, 'ne')}
              />
              <span
                className="crop-handle sw"
                onPointerDown={(e) => handlePointerDown(e, 'sw')}
              />
              <span
                className="crop-handle se"
                onPointerDown={(e) => handlePointerDown(e, 'se')}
              />
            </div>
          </div>
        </div>

        <div className="crop-footer">
          <button type="button" className="hud-btn" onClick={onCancel}>
            Cancel
          </button>
          <div className="crop-footer-right">
            <button type="button" className="hud-btn" onClick={onSkip}>
              Use Full Photo
            </button>
            <button type="button" className="hud-btn primary" onClick={handleConfirm}>
              Apply Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
