import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn.js';

export default function Spinner({ className, label = 'Loading…' }) {
  return (
    <div className={cn('flex items-center justify-center gap-2 text-sm text-ink-500', className)}>
      <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function FullPageLoader({ label = 'Loading VisaFlow…' }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner label={label} />
    </div>
  );
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-[30vh] items-center justify-center">
      <Spinner label={label} />
    </div>
  );
}
