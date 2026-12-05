/** Convert ISO country code to a flag emoji. */
export function flagEmoji(code) {
  if (!code || code.length !== 2) return '🌐';
  return code
    .toUpperCase()
    .replace(/./g, (character) =>
      String.fromCodePoint(127397 + character.charCodeAt(0)),
    );
}

export function formatMoney(cents, currency = 'USD') {
  if (cents === null || cents === undefined) return '—';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function formatDate(value) {
  if (!value) return '—';
  const date = DATE_ONLY.test(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(DATE_ONLY.test(value) ? { timeZone: 'UTC' } : {}),
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function timeAgo(value) {
  if (!value) return '';
  const date = new Date(value);
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const divisions = [
    { amount: 60, unit: 'second' },
    { amount: 60, unit: 'minute' },
    { amount: 24, unit: 'hour' },
    { amount: 7, unit: 'day' },
    { amount: 4.345, unit: 'week' },
    { amount: 12, unit: 'month' },
    { amount: Number.POSITIVE_INFINITY, unit: 'year' },
  ];

  let duration = seconds;
  for (const division of divisions) {
    if (Math.abs(duration) < division.amount) {
      return formatter.format(Math.round(duration), division.unit);
    }
    duration /= division.amount;
  }
  return formatDate(value);
}

export function processingLabel(min, max) {
  if (min == null && max == null) return 'Varies';
  if (min === max) return `${min} day${min === 1 ? '' : 's'}`;
  return `${min}–${max} days`;
}

export function humanFileSize(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Cache-busting image URL for a policy flyer (replaced files keep the same path). */
export function flyerUrl(flyer) {
  if (!flyer?.url) return '';
  const version = flyer.uploadedAt ? encodeURIComponent(flyer.uploadedAt) : '';
  return version ? `${flyer.url}?v=${version}` : flyer.url;
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export const STATUS_STYLES = {
  draft: 'bg-ink-100 text-ink-600 ring-1 ring-inset ring-ink-200',
  submitted: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  under_review: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
  additional_info_required: 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
  cancelled: 'bg-ink-100 text-ink-500 ring-1 ring-inset ring-ink-200',
  in_review: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  scheduled: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200',
  published: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  archived: 'bg-ink-100 text-ink-500 ring-1 ring-inset ring-ink-200',
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  verified: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  paid: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  unpaid: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
  eligible: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  eta: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
  not_eligible: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
  active: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  inactive: 'bg-ink-100 text-ink-500 ring-1 ring-inset ring-ink-200',
  queued: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  sent: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  failed: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
  skipped: 'bg-ink-100 text-ink-500 ring-1 ring-inset ring-ink-200',
  customer: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
  admin: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200',
  internal: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200',
  routing: 'bg-ink-100 text-ink-600 ring-1 ring-inset ring-ink-200',
};

export const STATUS_LABELS = {
  draft: 'Draft',
  submitted: 'Pending review',
  under_review: 'Under review',
  additional_info_required: 'Information required',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  in_review: 'In review',
  scheduled: 'Scheduled',
  published: 'Published',
  archived: 'Archived',
  pending: 'Pending',
  verified: 'Verified',
  paid: 'Paid',
  unpaid: 'Unpaid',
  eligible: 'Eligible',
  eta: 'ETA available',
  not_eligible: 'Not eligible',
  active: 'Active',
  inactive: 'Inactive',
  queued: 'Queued',
  sent: 'Sent',
  failed: 'Failed',
  skipped: 'Skipped',
  customer: 'Customer',
  admin: 'Admin',
  internal: 'Internal',
  routing: 'Routing',
};

export const NEXT_STEPS = {
  draft: 'Complete the form, upload your documents and pay the visa fee to submit.',
  submitted: 'Your application is in the queue. A visa officer will review it shortly.',
  under_review: 'A visa officer is reviewing your documents and information.',
  additional_info_required:
    'Please provide the requested information or documents and resubmit your application.',
  approved: 'Your visa has been approved. Check your email for collection or delivery details.',
  rejected: 'Your application was not approved. Review the decision note for details.',
  cancelled: 'This application was withdrawn.',
};

export function toneFor(status) {
  return STATUS_STYLES[status] || STATUS_STYLES.draft;
}

export function labelFor(status) {
  return STATUS_LABELS[status] || status;
}

/** Find a field's display value from an application's submitted data. */
export function displayFieldValue(field, value, countries = []) {
  if (value === undefined || value === null || value === '') {
    return field.type === 'checkbox' ? 'No' : '—';
  }
  if (field.type === 'checkbox') return value ? 'Yes' : 'No';
  if (field.type === 'date') return formatDate(value);
  if (field.type === 'select' || field.type === 'radio') {
    return field.options?.find((option) => option.value === value)?.label ?? String(value);
  }
  if (field.type === 'country') {
    const country = countries.find((item) => item.code === value);
    return country ? `${flagEmoji(value)} ${country.name}` : String(value);
  }
  return String(value);
}
