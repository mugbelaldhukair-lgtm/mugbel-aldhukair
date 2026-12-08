import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  X,
} from 'lucide-react';

interface BoqFilePreviewModalProps {
  fileName: string;
  fileType?: string;
  fileSize?: number;
  dataUrl?: string;
  fileUrl?: string;
  onClose: () => void;
}

type SheetDataMap = Record<string, string[][]>;

function getFileExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function triggerBoqDownload(params: {
  fileName: string;
  fileType?: string;
  dataUrl?: string;
  fileUrl?: string;
}) {
  const { fileName, fileType, dataUrl, fileUrl } = params;
  const target = dataUrl || fileUrl;
  if (!target) return;

  try {
    let blob: Blob;
    if (dataUrl) {
      const bytes = dataUrlToUint8Array(dataUrl);
      const buffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(buffer).set(bytes);
      blob = new Blob([buffer], { type: fileType || 'application/octet-stream' });
    } else {
      const resp = await fetch(target);
      blob = await resp.blob();
    }
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName || 'boq-attachment';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
  } catch {
    const link = document.createElement('a');
    link.href = target;
    link.download = fileName || 'boq-attachment';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}

export function BoqFilePreviewModal({
  fileName,
  fileType = '',
  fileSize,
  dataUrl,
  fileUrl,
  onClose,
}: BoqFilePreviewModalProps) {
  const ext = getFileExtension(fileName);
  const isSpreadsheet =
    ['xlsx', 'xls', 'csv', 'ods'].includes(ext) ||
    fileType.includes('spreadsheet') ||
    fileType.includes('excel') ||
    fileType.includes('csv');
  const isPdf = ext === 'pdf' || fileType.includes('pdf');
  const isImage =
    ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) || fileType.startsWith('image/');
  const isText = ext === 'txt' || fileType === 'text/plain';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [sheets, setSheets] = useState<SheetDataMap>({});
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState('');
  const [textContent, setTextContent] = useState('');
  const [pdfBlobUrl, setPdfBlobUrl] = useState('');

  useEffect(() => {
    let cancelled = false;
    let createdBlobUrl = '';

    async function loadPreview() {
      setLoading(true);
      setErrorMsg('');
      try {
        let bytes: Uint8Array | null = null;
        if (dataUrl) {
          bytes = dataUrlToUint8Array(dataUrl);
        } else if (fileUrl) {
          const resp = await fetch(fileUrl);
          if (!resp.ok) throw new Error('Could not fetch BOQ file.');
          bytes = new Uint8Array(await resp.arrayBuffer());
        }

        if (!bytes) {
          throw new Error('No file data available to preview.');
        }

        if (isSpreadsheet) {
          const workbook = XLSX.read(bytes, { type: 'array' });
          const parsed: SheetDataMap = {};
          for (const name of workbook.SheetNames) {
            const ws = workbook.Sheets[name];
            const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
              header: 1,
              defval: '',
            });
            parsed[name] = rows
              .slice(0, 300)
              .map((row) =>
                (Array.isArray(row) ? row : []).map((cell) =>
                  cell === null || cell === undefined ? '' : String(cell)
                )
              );
          }
          if (!cancelled) {
            setSheets(parsed);
            setSheetNames(workbook.SheetNames);
            setActiveSheet(workbook.SheetNames[0] || '');
          }
        } else if (isPdf) {
          const buffer = new ArrayBuffer(bytes.byteLength);
          new Uint8Array(buffer).set(bytes);
          const blob = new Blob([buffer], { type: 'application/pdf' });
          createdBlobUrl = URL.createObjectURL(blob);
          if (!cancelled) setPdfBlobUrl(createdBlobUrl);
        } else if (isText) {
          const decoded = new TextDecoder().decode(bytes);
          if (!cancelled) setTextContent(decoded);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Preview unavailable for this file format. You can still download it.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPreview();

    return () => {
      cancelled = true;
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [dataUrl, fileUrl, isSpreadsheet, isPdf, isText]);

  const activeRows = activeSheet ? sheets[activeSheet] || [] : [];
  const maxCols = activeRows.reduce((max, r) => Math.max(max, r.length), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/70 backdrop-blur-sm">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 bg-[#0F172A] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {isSpreadsheet ? (
              <FileSpreadsheet className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : isImage ? (
              <ImageIcon className="w-5 h-5 text-sky-300 shrink-0" />
            ) : (
              <FileText className="w-5 h-5 text-sky-300 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold truncate">
                {fileName}
              </h2>
              <p className="text-[11px] font-mono text-slate-300">
                {ext ? ext.toUpperCase() : 'FILE'}
                {fileSize !== undefined ? ` · ${Math.max(1, Math.round(fileSize / 1024))} KB` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => triggerBoqDownload({ fileName, fileType, dataUrl, fileUrl })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white cta-gradient"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download File</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close file preview"
              className="p-2 rounded-lg hover:bg-white/15 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-5 bg-slate-50">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
              <span>Loading BOQ file preview...</span>
            </div>
          ) : errorMsg ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-slate-700">{errorMsg}</p>
              <button
                type="button"
                onClick={() => triggerBoqDownload({ fileName, fileType, dataUrl, fileUrl })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cta-gradient"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download {fileName}</span>
              </button>
            </div>
          ) : isSpreadsheet ? (
            <div className="space-y-3">
              {sheetNames.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {sheetNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setActiveSheet(name)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        activeSheet === name
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}

              {activeRows.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                  This worksheet is empty.
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
                  <table className="w-full text-left text-xs border-collapse">
                    <tbody>
                      {activeRows.map((row, rowIdx) => (
                        <tr
                          key={rowIdx}
                          className={
                            rowIdx === 0
                              ? 'bg-slate-100 font-semibold text-[#0F172A]'
                              : 'border-t border-slate-100 hover:bg-slate-50/70'
                          }
                        >
                          <td className="px-2.5 py-2 border-r border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-400 w-10 text-right select-none">
                            {rowIdx + 1}
                          </td>
                          {Array.from({ length: maxCols }).map((_, colIdx) => (
                            <td
                              key={colIdx}
                              className="px-3 py-2 border-r border-slate-100 last:border-r-0 whitespace-pre-wrap min-w-[90px] max-w-[300px]"
                            >
                              {row[colIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : isPdf && pdfBlobUrl ? (
            <iframe
              src={pdfBlobUrl}
              title={fileName}
              className="w-full h-[68vh] rounded-xl border border-slate-200 bg-white"
            />
          ) : isImage ? (
            <div className="flex items-center justify-center bg-white border border-slate-200 rounded-xl p-4">
              <img
                src={dataUrl || fileUrl}
                alt={fileName}
                className="max-h-[68vh] w-auto object-contain rounded-lg"
              />
            </div>
          ) : isText ? (
            <pre className="bg-white border border-slate-200 rounded-xl p-4 font-mono text-xs text-slate-800 whitespace-pre-wrap overflow-x-auto">
              {textContent}
            </pre>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-[#0F172A] font-medium">
                Ready to download: {fileName}
              </p>
              <p className="text-xs text-slate-500">
                Inline preview is supported for Excel (.xlsx/.xls), CSV, PDF, TXT, and image files.
              </p>
              <button
                type="button"
                onClick={() => triggerBoqDownload({ fileName, fileType, dataUrl, fileUrl })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cta-gradient"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
