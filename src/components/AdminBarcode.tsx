import React, { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Check, Copy, Download, Lock } from 'lucide-react';

interface AdminBarcodeProps {
  code: string;
  productName?: string;
  orderId?: string;
  compact?: boolean;
}

function prepareCode128Payload(raw: string): {
  payload: string;
  normalized: boolean;
  displayCode: string;
} {
  const singleLine = raw.replace(/[\r\n]+/g, ' ').trim();
  if (!singleLine) {
    return { payload: '', normalized: false, displayCode: '' };
  }
  const isPrintableAscii = /^[\x20-\x7E]+$/.test(singleLine);
  if (isPrintableAscii) {
    return {
      payload: singleLine,
      normalized: false,
      displayCode: singleLine,
    };
  }
  return {
    payload: encodeURIComponent(singleLine),
    normalized: true,
    displayCode: singleLine,
  };
}

export const AdminBarcode: React.FC<AdminBarcodeProps> = ({
  code,
  productName,
  orderId,
  compact = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isValid, setIsValid] = useState(true);
  const [copied, setCopied] = useState(false);

  const { payload, normalized, displayCode } = useMemo(
    () => prepareCode128Payload(code),
    [code]
  );

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !payload) {
      setIsValid(false);
      return;
    }

    try {
      while (svgEl.firstChild) {
        svgEl.removeChild(svgEl.firstChild);
      }
      let validResult = true;
      JsBarcode(svgEl, payload, {
        format: 'CODE128',
        lineColor: '#0F172A',
        background: '#FFFFFF',
        width: compact ? 1.35 : payload.length > 40 ? 1.25 : 1.7,
        height: compact ? 34 : 46,
        margin: 8,
        displayValue: false,
        valid: (ok) => {
          validResult = ok;
        },
      });
      setIsValid(validResult);
    } catch {
      setIsValid(false);
    }
  }, [payload, compact]);

  if (!displayCode) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handleDownloadPng = () => {
    const svgEl = svgRef.current;
    if (!svgEl || !isValid) return;

    const svgSerializer = new XMLSerializer();
    const svgString = svgSerializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      try {
        const scale = 2;
        const paddingX = 24;
        const headerHeight = productName ? 28 : 14;
        const footerHeight = 32;
        const width = Math.max(img.width + paddingX * 2, 320);
        const height = headerHeight + img.height + footerHeight;

        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.scale(scale, scale);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);

        if (productName) {
          ctx.fillStyle = '#0F172A';
          ctx.font = '600 12px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          const label = orderId ? `${orderId} · ${productName}` : productName;
          ctx.fillText(label.slice(0, 56), width / 2, 18);
        }

        const drawX = Math.max(paddingX, (width - img.width) / 2);
        ctx.drawImage(img, drawX, headerHeight);

        ctx.fillStyle = '#334155';
        ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(displayCode.slice(0, 64), width / 2, headerHeight + img.height + 18);

        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        const safeSlug = displayCode
          .replace(/[^a-zA-Z0-9_-]+/g, '_')
          .slice(0, 32) || 'barcode';
        link.href = pngUrl;
        link.download = `admin-barcode-${safeSlug}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div
      className={`rounded-lg border ${
        compact
          ? 'bg-slate-800/90 border-slate-700 p-2.5 space-y-2'
          : 'bg-slate-50 border-slate-200 p-2.5 space-y-2 mt-2'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${
            compact ? 'text-amber-300' : 'text-amber-800 bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded'
          }`}
        >
          <Lock className="w-2.5 h-2.5 shrink-0" />
          <span>Admin Private Barcode · Hidden from Customer</span>
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
              compact
                ? 'border-slate-600 bg-slate-700 text-slate-100 hover:bg-slate-600'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-2.5 h-2.5 text-emerald-500" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-2.5 h-2.5" />
                <span>Copy ID</span>
              </>
            )}
          </button>

          {isValid && (
            <button
              type="button"
              onClick={handleDownloadPng}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
                compact
                  ? 'border-slate-600 bg-slate-700 text-slate-100 hover:bg-slate-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Download className="w-2.5 h-2.5" />
              <span>PNG</span>
            </button>
          )}
        </div>
      </div>

      {isValid ? (
        <div className="bg-white rounded-md border border-slate-200 px-2 py-1.5 overflow-x-auto flex flex-col items-center">
          <svg
            ref={svgRef}
            role="img"
            aria-label={`Admin private barcode for ${displayCode}`}
            className="max-w-full h-auto block"
          />
          <p
            title={displayCode}
            className="font-mono text-[11px] font-semibold text-[#0F172A] tracking-wide max-w-full truncate pt-0.5"
          >
            {displayCode}
          </p>
          {normalized && (
            <p className="text-[10px] text-slate-500">
              ASCII-encoded Code 128
            </p>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-md border border-amber-200 px-2.5 py-2 text-[11px] text-amber-800 font-mono">
          Unable to encode barcode for ID: {displayCode}
        </div>
      )}
    </div>
  );
};
