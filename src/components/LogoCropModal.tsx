import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export type LogoFrameShape = 'square' | 'circle' | 'wide';
export type LogoBgMode = 'transparent' | 'white' | 'navy';

interface LogoCropModalProps {
  sourceFile: File | null;
  sourceUrl?: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => Promise<void> | void;
}

const FRAME_CONFIG: Record<
  LogoFrameShape,
  {
    label: string;
    previewW: number;
    previewH: number;
    exportW: number;
    exportH: number;
  }
> = {
  square: {
    label: '1:1 Square',
    previewW: 280,
    previewH: 280,
    exportW: 512,
    exportH: 512,
  },
  circle: {
    label: '1:1 Circle',
    previewW: 280,
    previewH: 280,
    exportW: 512,
    exportH: 512,
  },
  wide: {
    label: '2:1 Wide',
    previewW: 336,
    previewH: 168,
    exportW: 720,
    exportH: 360,
  },
};

function renderLogoCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  img: HTMLImageElement,
  options: {
    shape: LogoFrameShape;
    bgMode: LogoBgMode;
    zoom: number;
    rotationDeg: number;
    offsetX: number;
    offsetY: number;
  }
) {
  const { shape, bgMode, zoom, rotationDeg, offsetX, offsetY } = options;
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }

  if (bgMode === 'white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  } else if (bgMode === 'navy') {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);
  }

  const baseScale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
  const drawScale = baseScale * zoom;
  const drawW = img.naturalWidth * drawScale;
  const drawH = img.naturalHeight * drawScale;

  ctx.translate(width / 2 + offsetX * width, height / 2 + offsetY * height);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

export function LogoCropModal({
  sourceFile,
  sourceUrl,
  onCancel,
  onConfirm,
}: LogoCropModalProps) {
  const [shape, setShape] = useState<LogoFrameShape>('square');
  const [bgMode, setBgMode] = useState<LogoBgMode>('transparent');
  const [zoom, setZoom] = useState(1);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origOffsetX: 0,
    origOffsetY: 0,
  });

  const frame = FRAME_CONFIG[shape];

  useEffect(() => {
    setLoadError('');
    setLoadedImg(null);
    let revokedUrl: string | null = null;
    const img = new Image();

    if (sourceFile) {
      revokedUrl = URL.createObjectURL(sourceFile);
      img.src = revokedUrl;
    } else if (sourceUrl) {
      img.crossOrigin = 'anonymous';
      img.src = sourceUrl;
    } else {
      return;
    }

    img.onload = () => {
      setLoadedImg(img);
      setZoom(1);
      setRotationDeg(0);
      setOffsetX(0);
      setOffsetY(0);
    };

    img.onerror = () => {
      setLoadError(
        sourceFile
          ? 'Unable to read this image file. Please choose a valid PNG, JPG, or WebP logo.'
          : 'This remote image URL blocks cross-origin cropping. Upload the logo file from your device instead.'
      );
    };

    return () => {
      if (revokedUrl) {
        URL.revokeObjectURL(revokedUrl);
      }
    };
  }, [sourceFile, sourceUrl]);

  const fillZoomFactor = useMemo(() => {
    if (!loadedImg) return 1;
    const fitScale = Math.min(
      frame.previewW / loadedImg.naturalWidth,
      frame.previewH / loadedImg.naturalHeight
    );
    const coverScale = Math.max(
      frame.previewW / loadedImg.naturalWidth,
      frame.previewH / loadedImg.naturalHeight
    );
    return Number((coverScale / fitScale).toFixed(2));
  }, [loadedImg, frame.previewW, frame.previewH]);

  const redrawPreview = useCallback(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !loadedImg) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(frame.previewW * dpr);
    const targetH = Math.round(frame.previewH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderLogoCanvas(ctx, targetW, targetH, loadedImg, {
      shape,
      bgMode,
      zoom,
      rotationDeg,
      offsetX,
      offsetY,
    });
  }, [loadedImg, frame.previewW, frame.previewH, shape, bgMode, zoom, rotationDeg, offsetX, offsetY]);

  useEffect(() => {
    redrawPreview();
  }, [redrawPreview]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!loadedImg) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: offsetX,
      origOffsetY: offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setOffsetX(dragStateRef.current.origOffsetX + dx / frame.previewW);
    setOffsetY(dragStateRef.current.origOffsetY + dy / frame.previewH);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((z) => Math.min(4, Math.max(0.4, Number((z + delta).toFixed(2)))));
  };

  const handleReset = () => {
    setZoom(1);
    setRotationDeg(0);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleApplyCrop = async () => {
    if (!loadedImg) return;
    setSubmitting(true);
    setLoadError('');
    try {
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = frame.exportW;
      exportCanvas.height = frame.exportH;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas export is unavailable in this browser.');
      }

      renderLogoCanvas(ctx, frame.exportW, frame.exportH, loadedImg, {
        shape,
        bgMode,
        zoom,
        rotationDeg,
        offsetX,
        offsetY,
      });

      const blob = await new Promise<Blob>((resolve, reject) => {
        exportCanvas.toBlob(
          (result) => {
            if (!result) {
              reject(new Error('Failed to export cropped logo image.'));
              return;
            }
            resolve(result);
          },
          'image/png'
        );
      });

      const baseName = sourceFile
        ? sourceFile.name.replace(/\.[^/.]+$/, '')
        : 'storefront-logo';
      const croppedFile = new File([blob], `${baseName}-cropped.png`, {
        type: 'image/png',
        lastModified: Date.now(),
      });

      await onConfirm(croppedFile);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to process cropped logo.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Crop and adjust website logo"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold">
              Crop &amp; Adjust Website Logo
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Drag to position, zoom or rotate, then upload automatically compressed ≤ 90 KB.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-50"
            aria-label="Close logo cropper"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {loadError && (
            <p className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {loadError}
            </p>
          )}

          {/* Frame Shape & Background Options */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(['square', 'circle', 'wide'] as LogoFrameShape[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setShape(item)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    shape === item
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {FRAME_CONFIG[item].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium">Fill:</span>
              {(
                [
                  { id: 'transparent', label: 'Clear' },
                  { id: 'white', label: 'White' },
                  { id: 'navy', label: 'Navy' },
                ] as { id: LogoBgMode; label: string }[]
              ).map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setBgMode(bg.id)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                    bgMode === bg.id
                      ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Crop Viewport */}
          <div className="flex flex-col items-center justify-center bg-slate-100 border border-slate-200 rounded-2xl p-5">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheelZoom}
              style={{ width: frame.previewW, height: frame.previewH }}
              className={`relative select-none touch-none cursor-grab active:cursor-grabbing overflow-hidden border-2 border-[#1D4ED8] shadow-inner ${
                shape === 'circle' ? 'rounded-full' : 'rounded-xl'
              } bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%),linear-gradient(-45deg,#e2e8f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e2e8f0_75%),linear-gradient(-45deg,transparent_75%,#e2e8f0_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0] bg-white`}
            >
              {loadedImg ? (
                <canvas
                  ref={previewCanvasRef}
                  style={{ width: frame.previewW, height: frame.previewH }}
                  className="block"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                  {loadError ? 'Cannot load image' : 'Loading logo...'}
                </div>
              )}

              {/* Rule-of-thirds center alignment guide */}
              <div className="pointer-events-none absolute inset-0 opacity-30">
                <div className="absolute left-1/3 top-0 bottom-0 w-px bg-[#1D4ED8]" />
                <div className="absolute left-2/3 top-0 bottom-0 w-px bg-[#1D4ED8]" />
                <div className="absolute top-1/3 left-0 right-0 h-px bg-[#1D4ED8]" />
                <div className="absolute top-2/3 left-0 right-0 h-px bg-[#1D4ED8]" />
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
              <Move className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Drag image to reposition · Scroll or slide to zoom</span>
            </div>
          </div>

          {/* Precision Sliders & Quick Actions */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                  <span className="font-medium">Zoom</span>
                  <span className="font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={4}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-[#1D4ED8] cursor-pointer"
                />
              </div>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(4, Number((z + 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRotationDeg((r) => ((r - 90 + 180) % 360) - 180)}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                title="Rotate 90° left"
                aria-label="Rotate 90 degrees left"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                  <span className="font-medium">Straighten / Rotate</span>
                  <span className="font-mono tabular-nums">{rotationDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={rotationDeg}
                  onChange={(e) => setRotationDeg(parseInt(e.target.value, 10))}
                  className="w-full accent-[#1D4ED8] cursor-pointer"
                />
              </div>
              <button
                type="button"
                onClick={() => setRotationDeg((r) => ((r + 90 + 180) % 360) - 180)}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                title="Rotate 90° right"
                aria-label="Rotate 90 degrees right"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffsetX(0);
                    setOffsetY(0);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700"
                >
                  <Minimize2 className="w-3 h-3" />
                  <span>Fit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(fillZoomFactor);
                    setOffsetX(0);
                    setOffsetY(0);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Fill</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Reset Adjustments
              </button>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!loadedImg || submitting}
              onClick={handleApplyCrop}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold text-white cta-gradient disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>
                {submitting ? 'Uploading ≤ 90 KB...' : 'Crop & Set Logo'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
