import { useRef, useState } from 'react';
import { ImagePlus, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { flyerUrl, humanFileSize } from '../lib/format.js';
import { cn } from '../lib/cn.js';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPT_ATTR = ACCEPTED.join(',');
const MAX_MB = 5;

/**
 * Marketing flyer attached to a visa policy. Images only, previewed inline,
 * with drag-and-drop, progress, replace and remove support.
 */
export default function FlyerUploader({
  flyer,
  onUpload,
  onRemove,
  disabled = false,
  maxSizeMB = MAX_MB,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function validate(file) {
    if (!ACCEPTED.includes(file.type)) {
      return 'Choose a JPEG, PNG or WebP image.';
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      return `The flyer must be smaller than ${maxSizeMB} MB.`;
    }
    return '';
  }

  async function handleFile(file) {
    if (!file || busy || disabled) return;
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

  async function handleRemove() {
    setError('');
    setBusy(true);
    try {
      await onRemove();
    } catch (err) {
      setError(err.message || 'Could not remove this flyer.');
    } finally {
      setBusy(false);
    }
  }

  const hasFlyer = Boolean(flyer?.url);

  return (
    <div
      className={cn(
        'rounded-2xl border bg-white p-4 transition',
        hasFlyer ? 'border-ink-200' : 'border-dashed border-ink-300',
        dragging && !disabled && 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10',
        disabled && 'opacity-70',
      )}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled && !busy) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-bold text-ink-900">
            <ImagePlus className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Marketing flyer
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
            Shown on the visa card and detail page. JPEG, PNG or WebP · max {maxSizeMB} MB.
          </p>
        </div>
        {hasFlyer && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            Published
          </span>
        )}
      </div>

      {hasFlyer ? (
        <div className="mt-3 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
          <img
            src={flyerUrl(flyer)}
            alt={flyer.originalName ? `Flyer: ${flyer.originalName}` : 'Visa flyer preview'}
            className="max-h-72 w-full bg-white object-contain"
          />
          <div className="flex flex-wrap items-center gap-3 border-t border-ink-100 bg-white p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-800">
                {flyer.originalName || 'Visa flyer'}
              </p>
              <p className="text-xs text-ink-400">
                {flyer.sizeBytes ? humanFileSize(flyer.sizeBytes) : 'Image'}
                {flyer.uploadedAt
                  ? ` · uploaded ${new Date(flyer.uploadedAt).toLocaleDateString('en-GB')}`
                  : ''}
              </p>
            </div>
            {!disabled && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-50 hover:text-brand-700"
                  aria-label="Replace flyer"
                  title="Replace flyer"
                  disabled={busy}
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-50 hover:text-rose-600"
                  aria-label="Remove flyer"
                  title="Remove flyer"
                  disabled={busy}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <label
          className={cn(
            'mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl px-4 py-8 text-center transition',
            disabled || busy ? 'cursor-not-allowed bg-ink-50' : 'hover:bg-ink-50',
          )}
        >
          <UploadCloud className="h-7 w-7 text-brand-600" aria-hidden="true" />
          <span className="mt-2 text-sm font-semibold text-ink-800">
            {busy ? 'Uploading…' : 'Drop a flyer here or browse'}
          </span>
          <span className="mt-0.5 text-xs text-ink-400">
            JPEG, PNG or WebP · max {maxSizeMB} MB
          </span>
        </label>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        onChange={(event) => handleFile(event.target.files?.[0])}
        disabled={disabled || busy}
        className="sr-only"
      />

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

      {disabled && (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-700">
          Save the policy first, then upload a flyer.
        </p>
      )}

      {error && (
        <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
