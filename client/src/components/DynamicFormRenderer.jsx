import { AlertCircle, Asterisk } from 'lucide-react';
import CountrySelect from './CountrySelect.jsx';
import { isVisible } from '../lib/validation.js';
import { cn } from '../lib/cn.js';

/**
 * Renders a visa policy's `requirements.sections` JSON as a real form.
 * The same JSON drives server validation, so the UI never needs to know about
 * a specific country or visa type.
 */

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function FieldShell({ field, error, children, className }) {
  const errorId = `field-${field.key}-error`;
  const helpId = `field-${field.key}-help`;

  return (
    <div className={cn('min-w-0', className)}>
      {field.type !== 'checkbox' && (
        <label htmlFor={`field-${field.key}`} className="field-label">
          {field.label}
          {field.required && (
            <Asterisk className="ml-1 inline h-3 w-3 text-rose-500" aria-label="required" />
          )}
        </label>
      )}
      {children}
      {field.help && !error && (
        <p id={helpId} className="field-help">
          {field.help}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error" role="alert">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

function FieldControl({ field, value, error, disabled, onChange, countries }) {
  const describedBy = [
    error ? `field-${field.key}-error` : null,
    field.help ? `field-${field.key}-help` : null,
  ]
    .filter(Boolean)
    .join(' ') || undefined;

  const common = {
    id: `field-${field.key}`,
    name: field.key,
    disabled,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    className: cn('field-input', error && 'field-input-error'),
  };

  switch (field.type) {
    case 'textarea':
      return (
        <textarea
          {...common}
          rows={field.rows ?? 4}
          value={value ?? ''}
          placeholder={field.placeholder}
          minLength={field.minLength}
          maxLength={field.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      );

    case 'select':
      return (
        <select
          {...common}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{field.placeholder || 'Select an option'}</option>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );

    case 'radio':
      return (
        <div
          id={`field-${field.key}`}
          role="radiogroup"
          aria-label={field.label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'grid gap-2',
            (field.options?.length ?? 0) > 3 ? 'sm:grid-cols-2' : '',
            error && 'rounded-xl ring-1 ring-rose-300',
          )}
        >
          {(field.options ?? []).map((option) => {
            const checked = String(value ?? '') === String(option.value);
            return (
              <label
                key={option.value}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition',
                  checked
                    ? 'border-brand-500 bg-brand-50 text-brand-900 ring-2 ring-brand-500/15'
                    : 'border-ink-200 bg-white text-ink-700 hover:border-ink-300 hover:bg-ink-50',
                  disabled && 'cursor-not-allowed opacity-60',
                )}
              >
                <input
                  type="radio"
                  name={field.key}
                  value={option.value}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onChange(option.value)}
                  className="h-4 w-4 border-ink-300 text-brand-600 focus:ring-brand-500"
                />
                {option.label}
              </label>
            );
          })}
        </div>
      );

    case 'checkbox':
      return (
        <label
          htmlFor={`field-${field.key}`}
          className={cn(
            'flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-sm transition',
            value === true
              ? 'border-brand-400 bg-brand-50/70'
              : 'border-ink-200 bg-white hover:bg-ink-50',
            error && 'border-rose-300 bg-rose-50/40',
            disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          <input
            id={`field-${field.key}`}
            name={field.key}
            type="checkbox"
            checked={value === true}
            disabled={disabled}
            onChange={(event) => onChange(event.target.checked)}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="leading-relaxed text-ink-700">
            <span className="font-semibold text-ink-900">{field.label}</span>
            {field.required && <span className="ml-1 text-rose-500">*</span>}
            {field.help && <span className="mt-0.5 block text-xs text-ink-400">{field.help}</span>}
          </span>
        </label>
      );

    case 'country':
      return (
        <CountrySelect
          countries={countries}
          value={value ?? ''}
          onChange={onChange}
          disabled={disabled}
          required={field.required}
          invalid={Boolean(error)}
          describedBy={describedBy}
          placeholder={field.placeholder || 'Select a country'}
        />
      );

    case 'number':
      return (
        <input
          {...common}
          type="number"
          inputMode="decimal"
          value={value ?? ''}
          placeholder={field.placeholder}
          min={field.min}
          max={field.max}
          step="any"
          onChange={(event) => onChange(event.target.value)}
        />
      );

    case 'date':
      return (
        <input
          {...common}
          type="date"
          value={value ?? ''}
          min={field.minDate === 'today' ? todayIso() : field.minDate}
          max={field.maxDate === 'today' ? todayIso() : field.maxDate}
          onChange={(event) => onChange(event.target.value)}
        />
      );

    case 'email':
      return (
        <input
          {...common}
          type="email"
          autoComplete="email"
          value={value ?? ''}
          placeholder={field.placeholder}
          minLength={field.minLength}
          maxLength={field.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      );

    case 'tel':
      return (
        <input
          {...common}
          type="tel"
          autoComplete="tel"
          value={value ?? ''}
          placeholder={field.placeholder}
          minLength={field.minLength}
          maxLength={field.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      );

    default:
      return (
        <input
          {...common}
          type="text"
          value={value ?? ''}
          placeholder={field.placeholder}
          minLength={field.minLength}
          maxLength={field.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      );
  }
}

export default function DynamicFormRenderer({
  requirements,
  values = {},
  errors = {},
  onChange,
  countries = [],
  disabled = false,
}) {
  if (!requirements?.sections?.length) {
    return (
      <p className="rounded-xl border border-dashed border-ink-200 bg-ink-50 p-5 text-sm text-ink-500">
        This visa policy has no application form configured yet.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {requirements.sections.map((section, sectionIndex) => {
        const visibleFields = section.fields.filter((field) => isVisible(field, values));
        if (!visibleFields.length) return null;

        return (
          <section key={section.key} aria-labelledby={`section-${section.key}`}>
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-extrabold text-brand-700">
                {sectionIndex + 1}
              </span>
              <div>
                <h3 id={`section-${section.key}`} className="text-base font-bold text-ink-900">
                  {section.title}
                </h3>
                {section.description && (
                  <p className="mt-0.5 text-sm leading-relaxed text-ink-500">
                    {section.description}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {visibleFields.map((field) => {
                const fullWidth = ['textarea', 'radio', 'checkbox'].includes(field.type);
                return (
                  <FieldShell
                    key={field.key}
                    field={field}
                    error={errors[field.key]}
                    className={fullWidth ? 'sm:col-span-2' : undefined}
                  >
                    <FieldControl
                      field={field}
                      value={values[field.key]}
                      error={errors[field.key]}
                      disabled={disabled}
                      onChange={(next) => onChange?.(field.key, next)}
                      countries={countries}
                    />
                  </FieldShell>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Flatten the policy sections into a single field list for validation. */
export function flattenFields(requirements) {
  return (requirements?.sections ?? []).flatMap((section) => section.fields ?? []);
}

/** Pre-fill fields that declare a `prefill` source from the applicant profile. */
export function withProfilePrefills(requirements, values, applicant = {}) {
  const sources = {
    fullName: applicant.fullName,
    email: applicant.email,
    phone: applicant.phone,
    nationality: applicant.nationalityCode,
  };
  const next = { ...values };
  for (const field of flattenFields(requirements)) {
    if (!field.prefill) continue;
    const current = next[field.key];
    if (current === undefined || current === null || current === '') {
      const source = sources[field.prefill];
      if (source) next[field.key] = source;
    }
  }
  return next;
}
