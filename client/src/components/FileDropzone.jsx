import { useRef, useState } from 'react';
import { Download, FileText, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { StatusBadge } from './ui/Badge.jsx';
import { downloadFile } from '../lib/api.js';
import { humanFileSize } from '../lib/format.js';
import { cn } from '../lib/cn.js';

const MIME_LABELS = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
};

function acceptedLabel(accept = []) {
  return accept.map((mime) => MIME_LABELS[mime] ?? mime).join(', ');
}

/**
 * One policy-defined document slot. Validates type and size client-side, shows
 * upload progress, and supports replacing or deleting an existing file.
 */
export default function FileDropzone({ slot, document, onUpload, onDelete, disabled = false }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function validate(file) {
    if (!slot.accept.includes(file.type)) {
      return `${slot.label} must be ${acceptedLabel(slot.accept)}.`;
    }
    if (file.size > slot.maxSizeMB * 1024 * 1024) {
      return `${slot.label} must be smaller than ${slot.maxSizeMB} MB.`;
    }
    return '';
  }

  async function handleFile(file) {
    if (!file || busy) return;
    const problem = validate(file);
    if (problem) {
      setError(problem);
      return;
    }

    setError('');
    setBusy(true);
    setProgress(0);
    try {
      await onUpload(file, setProgress);
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function onDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (disabled || busy) return;
    handleFile(event.dataTransfer.files?.[0]);
  }

  function onInputChange(event) {
    handleFile(event.target.files?.[0]);
  }

  async function handleDownload() {
    try {
      await downloadFile(document.downloadUrl, document.originalName);
    } catch (err) {
      setError(err.message || 'Download failed.');
    }
  }

  async function handleDelete() {
    setError('');
    setBusy(true);
    try {
      await onDelete(document);
    } catch (err) {
      setError(err.message || 'Could not remove this document.');
    } finally {
      setBusy(false);
    }
  }

  const hasFile = Boolean(document);

  return (
    <div
      className={cn(
        'rounded-2xl border bg-white p-4 transition',
        hasFile ? 'border-ink-200' : 'border-dashed border-ink-300',
        dragging && !disabled && 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10',
        disabled && 'opacity-70',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink-900">
            {slot.label}
            {slot.required ? (
              <span className="ml-1.5 text-xs font-semibold text-rose-500">Required</span>
            ) : (
              <span className="ml-1.5 text-xs font-semibold text-ink-400">Optional</span>
            )}
          </p>
          {slot.description && (
            <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{slot.description}</p>
          )}
        </div>
        {document && <StatusBadge status={document.status} />}
      </div>

      {hasFile ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-ink-50 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-brand-700 ring-1 ring-ink-100">
            <FileText className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink-800">{document.originalName}</p>
            <p className="text-xs text-ink-400">
              {humanFileSize(document.sizeBytes)}
              {document.uploadedAt ? ` · uploaded ${new Date(document.uploadedAt).toLocaleDateString('en-GB')}` : ''}
            </p>
            {document.status === 'rejected' && document.rejectionReason && (
              <p className="mt-1 text-xs font-medium text-rose-600">{document.rejectionReason}</p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleDownload}
              className="rounded-lg p-2 text-ink-500 transition hover:bg-white hover:text-brand-700"
              aria-label={`Download ${document.originalName}`}
              title="Download"
            >
              <Download className="h-4 w-4" />
            </button>
            {!disabled && (
              <>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="rounded-lg p-2 text-ink-500 transition hover:bg-white hover:text-brand-700"
                  aria-label={`Replace ${slot.label}`}
                  title="Replace file"
                  disabled={busy}
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="rounded-lg p-2 text-ink-500 transition hover:bg-white hover:text-rose-600"
                  aria-label={`Remove ${slot.label}`}
                  title="Remove file"
                  disabled={busy}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <label
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled && !busy) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl px-4 py-6 text-center transition',
            disabled || busy ? 'cursor-not-allowed bg-ink-50' : 'hover:bg-ink-50',
          )}
        >
          <UploadCloud className="h-7 w-7 text-brand-600" aria-hidden="true" />
          <span className="mt-2 text-sm font-semibold text-ink-800">
            {busy ? 'Uploading…' : 'Drop your file here or browse'}
          </span>
          <span className="mt-0.5 text-xs text-ink-400">
            {acceptedLabel(slot.accept)} · max {slot.maxSizeMB} MB
          </span>
          <input
            ref={inputRef}
            type="file"
            accept={slot.accept.join(',')}
            onChange={onInputChange}
            disabled={disabled || busy}
            className="sr-only"
          />
        </label>
      )}

      {!hasFile && !disabled && (
        <div className="mt-2 text-center">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="text-xs font-semibold text-brand-700 underline-offset-2 hover:underline disabled:opacity-50"
          >
            Choose a file
          </button>
        </div>
      )}

      {progress !== null && (
        <div className="mt-3" aria-live="polite">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
            <div
              className="h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-right text-[11px] font-semibold text-ink-400">{progress}%</p>
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
