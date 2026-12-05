import { FileText, Info } from 'lucide-react';
import { cn } from '../lib/cn.js';

const MIME_LABELS = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
};

const FIELD_TYPE_LABELS = {
  text: 'Text',
  textarea: 'Long text',
  email: 'Email',
  tel: 'Phone',
  number: 'Number',
  date: 'Date',
  select: 'Choose one',
  radio: 'Choose one',
  checkbox: 'Confirmation',
  country: 'Country',
};

/** Human-readable overview of a policy's dynamic requirements JSON. */
export default function RequirementsSummary({ requirements, className }) {
  if (!requirements?.sections?.length) {
    return (
      <p className="text-sm text-ink-500">
        This policy does not have a published requirements list yet.
      </p>
    );
  }

  return (
    <div className={cn('space-y-7', className)}>
      <div className="space-y-5">
        {requirements.sections.map((section, index) => (
          <section key={section.key}>
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-[11px] font-extrabold text-brand-700">
                {index + 1}
              </span>
              <div>
                <h4 className="text-sm font-bold text-ink-900">{section.title}</h4>
                {section.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
                    {section.description}
                  </p>
                )}
              </div>
            </div>
            <ul className="mt-2.5 flex flex-wrap gap-1.5 pl-8">
              {section.fields.map((field) => (
                <li
                  key={field.key}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-ink-100 bg-ink-50/70 px-2.5 py-1 text-xs font-medium text-ink-600"
                >
                  {field.label}
                  {field.required && (
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" title="Required" />
                  )}
                  <span className="text-[10px] uppercase tracking-wide text-ink-400">
                    {FIELD_TYPE_LABELS[field.type] ?? field.type}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {requirements.documents?.length > 0 && (
        <section>
          <h4 className="text-sm font-bold text-ink-900">Documents you will upload</h4>
          <ul className="mt-2.5 space-y-2">
            {requirements.documents.map((document) => (
              <li
                key={document.key}
                className="flex items-start gap-3 rounded-xl border border-ink-100 bg-white p-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-800">
                    {document.label}
                    <span
                      className={cn(
                        'ml-2 text-[10px] font-bold uppercase tracking-wide',
                        document.required ? 'text-rose-500' : 'text-ink-400',
                      )}
                    >
                      {document.required ? 'Required' : 'Optional'}
                    </span>
                  </p>
                  {document.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
                      {document.description}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-ink-400">
                    {document.accept.map((mime) => MIME_LABELS[mime] ?? mime).join(', ')} · max{' '}
                    {document.maxSizeMB} MB
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {requirements.notes?.length > 0 && (
        <section className="rounded-xl border border-sand-200 bg-sand-50 p-4">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-sand-900">
            <Info className="h-4 w-4" aria-hidden="true" /> Good to know
          </h4>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-sand-800">
            {requirements.notes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
