import { Clock3, UserRound } from 'lucide-react';
import { StatusBadge } from './ui/Badge.jsx';
import { formatDateTime, labelFor } from '../lib/format.js';
import { cn } from '../lib/cn.js';

/** Vertical status history, newest first. */
export default function ApplicationTimeline({ history = [], className }) {
  const entries = [...history].reverse();

  if (!entries.length) {
    return (
      <p className="rounded-xl border border-dashed border-ink-200 bg-ink-50 p-4 text-sm text-ink-500">
        No status updates yet.
      </p>
    );
  }

  return (
    <ol className={cn('relative space-y-5', className)}>
      <span
        className="absolute bottom-2 left-[7px] top-2 w-px bg-ink-200"
        aria-hidden="true"
      />
      {entries.map((entry, index) => (
        <li key={entry.id} className="relative pl-7">
          <span
            className={cn(
              'absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white ring-1',
              index === 0
                ? 'bg-brand-500 ring-brand-500'
                : 'bg-ink-200 ring-ink-200',
            )}
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={entry.toStatus} />
            {entry.fromStatus && entry.fromStatus !== entry.toStatus && (
              <span className="text-[11px] font-medium text-ink-400">
                from {labelFor(entry.fromStatus)}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
              <Clock3 className="h-3 w-3" aria-hidden="true" />
              {formatDateTime(entry.createdAt)}
            </span>
          </div>
          {entry.note && (
            <p className="mt-1.5 text-sm leading-relaxed text-ink-700">{entry.note}</p>
          )}
          {entry.changedBy && (
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-ink-400">
              <UserRound className="h-3 w-3" aria-hidden="true" />
              {entry.changedBy.fullName}
              <span className="capitalize">({entry.changedBy.role})</span>
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
