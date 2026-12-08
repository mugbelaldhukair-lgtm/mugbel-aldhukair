export const MAX_CLOUDINARY_IMAGE_BYTES = 90 * 1024; // 90 KB strict cap

export interface OptimizedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

function loadImageElement(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to decode image file. Please choose a valid JPG, PNG, or WebP image.'));
    };
    img.src = objectUrl;
  });
}

function drawCrispResized(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  fillWhiteBackground: boolean
): HTMLCanvasElement {
  // Progressive halving preserves fine marble veins and edge crispness when scaling down > 2x
  let currentCanvas: HTMLCanvasElement | null = null;
  let curW = srcW;
  let curH = srcH;

  if (curW / targetW > 2) {
    while (curW * 0.5 > targetW) {
      const nextW = Math.max(targetW, Math.round(curW * 0.5));
      const nextH = Math.max(targetH, Math.round(curH * 0.5));
      const stepCanvas = document.createElement('canvas');
      stepCanvas.width = nextW;
      stepCanvas.height = nextH;
      const stepCtx = stepCanvas.getContext('2d');
      if (!stepCtx) break;
      stepCtx.imageSmoothingEnabled = true;
      stepCtx.imageSmoothingQuality = 'high';
      stepCtx.drawImage(currentCanvas ?? source, 0, 0, curW, curH, 0, 0, nextW, nextH);
      currentCanvas = stepCanvas;
      curW = nextW;
      curH = nextH;
    }
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available in this browser.');
  }

  if (fillWhiteBackground) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(currentCanvas ?? source, 0, 0, curW, curH, 0, 0, targetW, targetH);
  return outCanvas;
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode compressed image.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

async function detectPreferredCodec(): Promise<'image/webp' | 'image/jpeg'> {
  const probe = document.createElement('canvas');
  probe.width = 4;
  probe.height = 4;
  try {
    const blob = await encodeCanvas(probe, 'image/webp', 0.9);
    return blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  } catch {
    return 'image/jpeg';
  }
}

async function binarySearchQuality(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  minQ: number,
  maxQ: number,
  maxBytes: number
): Promise<Blob | null> {
  const atMax = await encodeCanvas(canvas, mimeType, maxQ);
  if (atMax.size <= maxBytes) {
    return atMax;
  }

  const atMin = await encodeCanvas(canvas, mimeType, minQ);
  if (atMin.size > maxBytes) {
    return null;
  }

  let low = minQ;
  let high = maxQ;
  let bestBlob = atMin;

  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2;
    const candidate = await encodeCanvas(canvas, mimeType, mid);
    if (candidate.size <= maxBytes) {
      bestBlob = candidate;
      low = mid;
    } else {
      high = mid;
    }
  }

  return bestBlob;
}

/**
 * Compresses any input image to strictly <= 90 KB while maximizing perceptual quality
 * using WebP encoding, progressive downsampling, and binary-search quality tuning.
 */
export async function compressImageToMaxSize(
  file: File,
  maxBytes: number = MAX_CLOUDINARY_IMAGE_BYTES
): Promise<OptimizedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files can be uploaded.');
  }

  const originalBytes = file.size;

  // Already within the 90 KB limit in a web-ready format: keep untouched
  if (
    originalBytes <= maxBytes &&
    (file.type === 'image/webp' || file.type === 'image/jpeg' || file.type === 'image/png')
  ) {
    const decoded = await loadImageElement(file);
    decoded.cleanup();
    return {
      file,
      originalBytes,
      compressedBytes: originalBytes,
      width: decoded.width,
      height: decoded.height,
      wasCompressed: false,
    };
  }

  const decoded = await loadImageElement(file);
  try {
    const { source, width: origW, height: origH } = decoded;
    const mimeType = await detectPreferredCodec();
    const fillWhite = mimeType === 'image/jpeg';
    const longestSide = Math.max(origW, origH);

    // Phase 1: High-fidelity perceptual band (quality 0.74 - 0.92) across crisp architectural dimensions
    const primaryDims = [1600, 1360, 1140, 960, 800, 680];
    const candidateDims = Array.from(
      new Set(primaryDims.map((d) => Math.min(d, longestSide)))
    ).sort((a, b) => b - a);

    let finalBlob: Blob | null = null;
    let finalW = origW;
    let finalH = origH;

    for (const dim of candidateDims) {
      const scale = Math.min(1, dim / longestSide);
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));
      const canvas = drawCrispResized(source, origW, origH, targetW, targetH, fillWhite);

      const best = await binarySearchQuality(canvas, mimeType, 0.74, 0.92, maxBytes);
      if (best) {
        finalBlob = best;
        finalW = targetW;
        finalH = targetH;
        break;
      }
    }

    // Phase 2: Guarantee <= 90 KB even on ultra-high-frequency noisy textures
    if (!finalBlob) {
      const fallbackDims = [680, 560, 460, 380, 320];
      for (const dim of fallbackDims) {
        const scale = Math.min(1, dim / longestSide);
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));
        const canvas = drawCrispResized(source, origW, origH, targetW, targetH, fillWhite);

        const best = await binarySearchQuality(canvas, mimeType, 0.42, 0.73, maxBytes);
        if (best) {
          finalBlob = best;
          finalW = targetW;
          finalH = targetH;
          break;
        }
      }
    }

    if (!finalBlob || finalBlob.size > maxBytes) {
      throw new Error('Could not optimize this image under 90 KB without losing clarity. Try a cleaner photo.');
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'material';
    const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
    const optimizedFile = new File([finalBlob], `${baseName}.${ext}`, {
      type: mimeType,
      lastModified: Date.now(),
    });

    return {
      file: optimizedFile,
      originalBytes,
      compressedBytes: optimizedFile.size,
      width: finalW,
      height: finalH,
      wasCompressed: true,
    };
  } finally {
    decoded.cleanup();
  }
}

export function formatFileSizeKB(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}
