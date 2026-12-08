import { useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, FileSpreadsheet, Trash2, Upload, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { BAHRAIN_LOCATIONS, BulkQuote, StorefrontConfig } from '../types';
import { createBulkQuote } from '../services/firestoreService';
import { getDefaultCloudinaryConfig, uploadRawFileToCloudinary } from '../utils/cloudinary';

interface BulkQuoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  storefrontConfig?: StorefrontConfig;
  onRequireAuth: (reason: string) => void;
  onQuoteSubmitted: (quote: BulkQuote) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function BulkQuoteModal({
  isOpen,
  onClose,
  user,
  storefrontConfig,
  onRequireAuth,
  onQuoteSubmitted,
}: BulkQuoteModalProps) {
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState(user?.displayName || '');
  const [phoneBahrain, setPhoneBahrain] = useState('+973 ');
  const [projectLocation, setProjectLocation] = useState<string>(BAHRAIN_LOCATIONS[0]);
  const [materialDetails, setMaterialDetails] = useState('');
  const [boqSummary, setBoqSummary] = useState('');
  const [boqFileName, setBoqFileName] = useState('');
  const [boqFileType, setBoqFileType] = useState('');
  const [boqFileSize, setBoqFileSize] = useState<number>(0);
  const [boqFileData, setBoqFileData] = useState('');
  const [boqFileUrl, setBoqFileUrl] = useState('');
  const [processingFile, setProcessingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedQuote, setSubmittedQuote] = useState<BulkQuote | null>(null);

  if (!isOpen) return null;

  const clearBoqAttachment = () => {
    setBoqFileName('');
    setBoqFileType('');
    setBoqFileSize(0);
    setBoqFileData('');
    setBoqFileUrl('');
  };

  const handleBoqFile = async (file: File) => {
    setErrorMsg('');
    setProcessingFile(true);
    try {
      const ext = file.name.toLowerCase().split('.').pop() || '';
      const resolvedType = file.type || 'application/octet-stream';
      setBoqFileName(file.name);
      setBoqFileType(resolvedType);
      setBoqFileSize(file.size);
      setBoqFileData('');
      setBoqFileUrl('');

      if (file.type.includes('text') || ext === 'csv' || ext === 'txt') {
        const text = await file.text();
        setBoqSummary(`File: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)\n${text.slice(0, 1200)}`);
      } else if (ext === 'xlsx' || ext === 'xls' || ext === 'ods') {
        try {
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: 'array' });
          const firstSheet = wb.SheetNames[0];
          const rows = firstSheet
            ? XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[firstSheet], { header: 1, defval: '' })
            : [];
          const previewLines = rows
            .slice(0, 6)
            .map((r) => (Array.isArray(r) ? r.filter((c) => c !== '').join(' | ') : ''))
            .filter(Boolean)
            .join('\n');
          setBoqSummary(
            `Uploaded BOQ file: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB · ${rows.length} rows in ${firstSheet || 'Sheet1'})${
              previewLines ? `\n${previewLines.slice(0, 1000)}` : ''
            }`
          );
        } catch {
          setBoqSummary(
            `Uploaded BOQ file: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`
          );
        }
      } else {
        setBoqSummary(
          `Uploaded BOQ file: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`
        );
      }

      if (file.size <= 650 * 1024) {
        const dataUrl = await readFileAsDataUrl(file);
        if (dataUrl.length <= 920000) {
          setBoqFileData(dataUrl);
        } else {
          setErrorMsg('Encoded BOQ file exceeds Firestore document limit. Please upload a file under 650 KB.');
        }
      } else {
        const cloudConfig = getDefaultCloudinaryConfig(storefrontConfig);
        if (cloudConfig.cloudName && cloudConfig.uploadPreset) {
          const url = await uploadRawFileToCloudinary(file, cloudConfig);
          setBoqFileUrl(url);
        } else {
          clearBoqAttachment();
          setErrorMsg(
            'BOQ file is larger than 650 KB. Please compress/trim the file under 650 KB or configure Cloudinary in Admin Settings.'
          );
        }
      }
    } catch (err) {
      clearBoqAttachment();
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach BOQ file.');
    } finally {
      setProcessingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth('Sign in with Google to submit a trackable B2B BOQ quote request.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const quote = await createBulkQuote({
        userId: user.uid,
        companyName,
        contactPerson: contactPerson || user.displayName || 'Project Engineer',
        phoneBahrain,
        projectLocation,
        materialDetails,
        boqSummary,
        boqFileName: boqFileName || undefined,
        boqFileType: boqFileType || undefined,
        boqFileSize: boqFileName ? boqFileSize : undefined,
        boqFileUrl: boqFileUrl || undefined,
        boqFileData: boqFileData || undefined,
      });
      setSubmittedQuote(quote);
      clearBoqAttachment();
      setBoqSummary('');
      setMaterialDetails('');
      onQuoteSubmitted(quote);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit quote request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F172A] to-[#1D4ED8] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-sky-300" />
            <div>
              <h2 className="font-display text-lg font-semibold">
                Request B2B Contractor Bulk Quote
              </h2>
              <p className="text-xs text-sky-200">
                Upload BOQ or specify container/pallet volumes for Bahrain projects
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedQuote(null);
              onClose();
            }}
            aria-label="Close bulk quote dialog"
            className="p-1.5 rounded-lg hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedQuote ? (
          <div className="p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-xl font-bold text-[#0F172A]">
                BOQ Quote Request Submitted
              </h3>
              <p className="font-mono text-sm text-[#1D4ED8] font-semibold">
                {submittedQuote.quoteId}
              </p>
              <p className="text-sm text-[#475569] max-w-md mx-auto">
                Our Salmabad commercial estimating desk will review your project specifications and post BHD bulk pricing in your Account Dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSubmittedQuote(null);
                onClose();
              }}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white cta-gradient"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {!user && (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-3">
                <p className="text-xs text-[#1E3A8A]">
                  Sign in so you can track quote pricing, status updates, and print PDF quotations.
                </p>
                <button
                  type="button"
                  onClick={() => onRequireAuth('Sign in to submit your BOQ quote request.')}
                  className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              </div>
            )}

            {errorMsg && (
              <p className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contracting / Engineering Company *
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Gulf Horizon Contracting W.L.L."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contact Person / QS Engineer *
                </label>
                <input
                  type="text"
                  required
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Eng. Khalid Al Mansoor"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bahrain Contact Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={phoneBahrain}
                  onChange={(e) => setPhoneBahrain(e.target.value)}
                  placeholder="+973 3600 4455"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Project Location in Bahrain *
                </label>
                <select
                  value={projectLocation}
                  onChange={(e) => setProjectLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#1D4ED8]"
                >
                  {BAHRAIN_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Material Scope &amp; Required Quantities *
              </label>
              <textarea
                rows={4}
                required
                minLength={5}
                value={materialDetails}
                onChange={(e) => setMaterialDetails(e.target.value)}
                placeholder="Example: 850 sq.m Calacatta Gold 20mm marble slabs, 1,200 bags OPC 42.5N cement, 400 bags Pro-Bond C2TE S1 adhesive for Villa Complex in Saar..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Attach BOQ / Material Schedule (Excel, CSV, PDF, TXT, Image)
                  </p>
                  <p className="text-[11px] text-[#475569] truncate">
                    {processingFile
                      ? 'Reading & attaching file...'
                      : boqFileName
                      ? `Attached: ${boqFileName} (${Math.max(1, Math.round(boqFileSize / 1024))} KB) — ready for Admin preview & download`
                      : 'Optional — or paste BOQ line items below (up to 650 KB directly, or larger via Cloudinary)'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {boqFileName && (
                    <button
                      type="button"
                      onClick={clearBoqAttachment}
                      aria-label="Remove attached BOQ file"
                      className="p-1.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#0F172A] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{processingFile ? 'Reading...' : boqFileName ? 'Replace File' : 'Select BOQ File'}</span>
                    <input
                      type="file"
                      accept=".csv,.txt,.pdf,.xlsx,.xls,.ods,image/*"
                      disabled={processingFile}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) handleBoqFile(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <textarea
                rows={2}
                value={boqSummary}
                onChange={(e) => setBoqSummary(e.target.value)}
                placeholder="Optional BOQ line items or delivery schedule notes..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono text-xs focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white cta-gradient disabled:opacity-60"
              >
                {submitting ? 'Submitting BOQ...' : 'Submit Bulk Quote Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
