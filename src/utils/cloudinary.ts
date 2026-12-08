import { compressImageToMaxSize, MAX_CLOUDINARY_IMAGE_BYTES } from './imageOptimizer';

export interface CloudinaryConfig {
  cloudName: string;
  uploadPreset: string;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  optimizedUrl: string;
  publicId: string;
  width?: number;
  height?: number;
  originalBytes: number;
  compressedBytes: number;
}

export interface CloudinaryDestroyResponse {
  configured: boolean;
  deleted: string[];
  failed: { url: string; reason: string }[];
  skipped: string[];
  message?: string;
}

/**
 * Automatically injects Cloudinary transformation flags (f_auto, q_auto)
 * into res.cloudinary.com URLs for crisp, fast-loading stone/marble textures.
 */
export function optimizeCloudinaryUrl(url: string, width?: number): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  if (url.includes('/image/upload/f_auto')) {
    return url;
  }
  const transforms = width ? `f_auto,q_auto,w_${width},c_limit` : 'f_auto,q_auto';
  return url.replace('/image/upload/', `/image/upload/${transforms}/`);
}

export function isCloudinaryUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'res.cloudinary.com' && parsed.pathname.includes('/image/upload/');
  } catch {
    return false;
  }
}

export function getDefaultCloudinaryConfig(configOverride?: {
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
}): CloudinaryConfig {
  const envCloud = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined) || '';
  const envPreset = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined) || '';
  return {
    cloudName: (configOverride?.cloudinaryCloudName || envCloud).trim(),
    uploadPreset: (configOverride?.cloudinaryUploadPreset || envPreset).trim(),
  };
}

export async function uploadToCloudinary(
  file: File,
  config: CloudinaryConfig
): Promise<CloudinaryUploadResult> {
  const cloudName = config.cloudName.trim();
  const uploadPreset = config.uploadPreset.trim();

  if (!cloudName || !uploadPreset) {
    throw new Error('Configure your Cloudinary Cloud Name and Unsigned Upload Preset in Admin Settings first.');
  }

  // Strictly enforce <= 90 KB high-quality compression prior to upload
  const optimized = await compressImageToMaxSize(file, MAX_CLOUDINARY_IMAGE_BYTES);
  if (optimized.file.size > MAX_CLOUDINARY_IMAGE_BYTES) {
    throw new Error('Image exceeds the 90 KB upload limit.');
  }

  const formData = new FormData();
  formData.append('file', optimized.file);
  formData.append('upload_preset', uploadPreset);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    let message = `Cloudinary upload failed (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.error?.message) {
        message = errData.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  const data = await response.json();
  const secureUrl = String(data.secure_url || '');
  return {
    secureUrl,
    optimizedUrl: optimizeCloudinaryUrl(secureUrl),
    publicId: String(data.public_id || ''),
    width: typeof data.width === 'number' ? data.width : optimized.width,
    height: typeof data.height === 'number' ? data.height : optimized.height,
    originalBytes: optimized.originalBytes,
    compressedBytes: optimized.compressedBytes,
  };
}

export async function uploadRawFileToCloudinary(
  file: File,
  config: CloudinaryConfig
): Promise<string> {
  const cloudName = config.cloudName.trim();
  const uploadPreset = config.uploadPreset.trim();
  if (!cloudName || !uploadPreset) {
    throw new Error('Cloudinary preset is not configured.');
  }
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`,
    { method: 'POST', body: formData }
  );
  if (!response.ok) {
    throw new Error(`File upload failed (${response.status})`);
  }
  const data = await response.json();
  return String(data.secure_url || '');
}

export async function deleteCloudinaryImages(
  imageUrls: string[],
  idToken: string
): Promise<CloudinaryDestroyResponse> {
  const cloudinaryUrls = imageUrls.filter(isCloudinaryUrl);
  if (cloudinaryUrls.length === 0) {
    return { configured: true, deleted: [], failed: [], skipped: imageUrls };
  }

  const response = await fetch('/api/cloudinary/destroy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ imageUrls: cloudinaryUrls }),
  });

  const payload = (await response.json().catch(() => ({}))) as CloudinaryDestroyResponse & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error || `Failed to delete Cloudinary images (${response.status})`);
  }

  return payload;
}
