import { useState } from 'react';
import { ImagePlus, Link2, Trash2, UploadCloud } from 'lucide-react';
import { StorefrontConfig } from '../types';
import { STUDIO_ASSET_IMAGES } from '../data/catalogDefaults';
import { auth } from '../firebase';
import {
  deleteCloudinaryImages,
  getDefaultCloudinaryConfig,
  isCloudinaryUrl,
  optimizeCloudinaryUrl,
  uploadToCloudinary,
} from '../utils/cloudinary';
import { formatFileSizeKB } from '../utils/imageOptimizer';
import { MaterialImage } from './MaterialImage';

interface CloudinaryUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
  storefrontConfig: StorefrontConfig;
  onGoToSettings?: () => void;
}

export function CloudinaryUploader({
  images,
  onChange,
  storefrontConfig,
  onGoToSettings,
}: CloudinaryUploaderProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadSummary, setUploadSummary] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [sessionUploads, setSessionUploads] = useState<string[]>([]);

  const cloudConfig = getDefaultCloudinaryConfig(storefrontConfig);
  const isConfigured = Boolean(cloudConfig.cloudName && cloudConfig.uploadPreset);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    setUploadSummary('');

    if (!isConfigured) {
      setErrorMsg(
        'Configure your Cloudinary Cloud Name and Unsigned Upload Preset in Storefront Settings first, or paste an image URL / choose a studio sample below.'
      );
      return;
    }

    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      const summaries: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const result = await uploadToCloudinary(file, cloudConfig);
        uploadedUrls.push(result.optimizedUrl);
        summaries.push(
          `${formatFileSizeKB(result.originalBytes)} → ${formatFileSizeKB(result.compressedBytes)}`
        );
      }
      setSessionUploads((prev) => [...prev, ...uploadedUrls]);
      onChange([...images, ...uploadedUrls].slice(0, 10));
      if (summaries.length > 0) {
        setUploadSummary(`Optimized & uploaded (≤ 90 KB): ${summaries.join(', ')}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cloudinary upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddManualUrl = () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    onChange([...images, optimizeCloudinaryUrl(trimmed)].slice(0, 10));
    setManualUrl('');
  };

  const handleRemove = async (idx: number) => {
    const targetUrl = images[idx];
    onChange(images.filter((_, i) => i !== idx));

    if (targetUrl && sessionUploads.includes(targetUrl) && isCloudinaryUrl(targetUrl)) {
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (idToken) {
          await deleteCloudinaryImages([targetUrl], idToken);
          setSessionUploads((prev) => prev.filter((u) => u !== targetUrl));
        }
      } catch {
        // Non-blocking cleanup
      }
    }
  };

  const handleSetPrimary = (idx: number) => {
    if (idx === 0) return;
    const next = [...images];
    const [picked] = next.splice(idx, 1);
    next.unshift(picked);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#0F172A]">
          Product Images (Cloudinary f_auto, q_auto)
        </label>
        {!isConfigured && onGoToSettings && (
          <button
            type="button"
            onClick={onGoToSettings}
            className="text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            Configure Cloudinary Preset
          </button>
        )}
      </div>

      {/* Drag and Drop Upload Widget */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors ${
          dragging
            ? 'border-[#1D4ED8] bg-blue-50/70'
            : 'border-slate-300 bg-slate-50 hover:border-slate-400'
        }`}
      >
        <UploadCloud className="w-7 h-7 text-[#1D4ED8] mx-auto mb-2" />
        <p className="text-xs font-semibold text-[#0F172A]">
          {uploading
            ? 'Optimizing to ≤ 90 KB & uploading to Cloudinary...'
            : 'Drag & drop marble, granite, or material photos (auto-optimized ≤ 90 KB)'}
        </p>
        <p className="text-[11px] text-[#475569] mt-0.5 mb-3">
          {isConfigured
            ? `Connected to Cloudinary (${cloudConfig.cloudName} · ${cloudConfig.uploadPreset})`
            : 'Cloudinary unsigned preset not set yet — paste URL or pick studio texture below'}
        </p>

        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#0F172A] cursor-pointer">
          <ImagePlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
          <span>{uploading ? 'Optimizing & Uploading...' : 'Select Images'}</span>
          <input
            type="file"
            multiple
            accept="image/*"
            disabled={uploading}
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
      </div>

      {uploadSummary && (
        <p className="text-xs font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
          {uploadSummary}
        </p>
      )}

      {errorMsg && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
          {errorMsg}
        </p>
      )}

      {/* Paste URL or Pick Studio Sample */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="url"
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            placeholder="Paste https://res.cloudinary.com/... URL"
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
        <button
          type="button"
          onClick={handleAddManualUrl}
          className="px-3 h-9 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
        >
          Add URL
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        <span>Studio presets:</span>
        {Object.entries(STUDIO_ASSET_IMAGES).map(([key, url]) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange([...images, url].slice(0, 10))}
            className="px-2 py-0.5 rounded border border-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] capitalize bg-white"
          >
            + {key}
          </button>
        ))}
      </div>

      {/* Image Preview Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className={`relative aspect-[4/3] rounded-lg overflow-hidden border bg-slate-100 group ${
                idx === 0 ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20' : 'border-slate-200'
              }`}
            >
              <MaterialImage
                src={url}
                alt={`Product preview ${idx + 1}`}
                className="w-full h-full object-cover"
                widthHint={240}
              />
              <div className="absolute inset-x-0 bottom-0 p-1 bg-slate-900/75 flex items-center justify-between text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => handleSetPrimary(idx)}
                  className="px-1.5 py-0.5 hover:underline"
                >
                  {idx === 0 ? 'Primary' : 'Make Main'}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label="Remove image"
                  className="p-0.5 hover:text-red-300"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
