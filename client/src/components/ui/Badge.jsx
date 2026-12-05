import { cn } from '../../lib/cn.js';
import { toneFor, labelFor } from '../../lib/format.js';

export default function Badge({ tone, children, className }) {
  return <span className={cn('chip', tone, className)}>{children}</span>;
}

export function StatusBadge({ status, className }) {
  return (
    <Badge tone={toneFor(status)} className={className}>
      {labelFor(status)}
    </Badge>
  );
}

export function EligibilityBadge({ status, className }) {
  const dot = {
    eligible: 'bg-emerald-500',
    eta: 'bg-sky-500',
    not_eligible: 'bg-rose-500',
  }[status];
  return (
    <Badge tone={toneFor(status)} className={className}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dot)} aria-hidden="true" />
      {labelFor(status)}
    </Badge>
  );
}
