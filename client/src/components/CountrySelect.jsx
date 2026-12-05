import { useId } from 'react';
import { cn } from '../lib/cn.js';
import { flagEmoji } from '../lib/format.js';

/**
 * Reusable country picker. `countries` is the array returned by
 * GET /api/countries ({ code, name, region, policyCount }).
 */
export default function CountrySelect({
  countries = [],
  value = '',
  onChange,
  id,
  name,
  placeholder = 'Select a country',
  disabled = false,
  required = false,
  invalid = false,
  className,
  describedBy,
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base leading-none"
      >
        {value ? flagEmoji(value) : '🌐'}
      </span>
      <select
        id={selectId}
        name={name}
        value={value || ''}
        onChange={(event) => onChange?.(event.target.value)}
        disabled={disabled}
        required={required}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn('field-input pl-10', invalid && 'field-input-error', className)}
        {...props}
      >
        <option value="">{placeholder}</option>
        {countries.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name} ({country.code})
          </option>
        ))}
      </select>
    </div>
  );
}
