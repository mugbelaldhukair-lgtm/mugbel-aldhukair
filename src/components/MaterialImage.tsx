import { useState } from 'react';
import { Layers } from 'lucide-react';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';

interface MaterialImageProps {
  src?: string;
  alt: string;
  className?: string;
  widthHint?: number;
}

export function MaterialImage({ src, alt, className = '', widthHint }: MaterialImageProps) {
  const [failed, setFailed] = useState(false);
  const optimizedSrc = src ? optimizeCloudinaryUrl(src, widthHint) : '';

  if (!optimizedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 text-slate-400 p-4 text-center ${className}`}
      >
        <Layers className="w-8 h-8 mb-2 text-[#1D4ED8]/50" />
        <span className="text-xs font-medium text-slate-500 line-clamp-2 max-w-[180px]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={optimizedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
