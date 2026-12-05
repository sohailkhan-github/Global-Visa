import { ArrowUpRight, CalendarClock, FileCheck2, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EligibilityBadge } from './ui/Badge.jsx';
import { flagEmoji, flyerUrl, formatMoney, processingLabel } from '../lib/format.js';
import { cn } from '../lib/cn.js';

function visaTypeLabel(type = '') {
  return type
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Compact, reusable summary of one visa policy. */
export default function VisaCard({ policy, to, className }) {
  const stay = policy.maxStayDays
    ? `${policy.maxStayDays} day${policy.maxStayDays === 1 ? '' : 's'}`
    : 'Varies';

  return (
    <Link
      to={to}
      className={cn(
        'group flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-xl">
            {flagEmoji(policy.country?.code)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink-900">{policy.country?.name}</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">
              {visaTypeLabel(policy.visaType)}
            </p>
          </div>
        </div>
        <EligibilityBadge status={policy.eligibility?.status ?? 'eligible'} />
      </div>

      {policy.flyer?.url && (
        <div className="-mx-5 mt-4 overflow-hidden border-y border-ink-100 bg-ink-50">
          <img
            src={flyerUrl(policy.flyer)}
            alt={`${policy.name} flyer`}
            loading="lazy"
            className="h-36 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        </div>
      )}

      <h3 className="mt-4 text-base font-extrabold leading-snug text-ink-900 group-hover:text-brand-800">
        {policy.name}
      </h3>
      {policy.summary && (
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-500">{policy.summary}</p>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-ink-100 pt-3.5 text-xs">
        <div>
          <dt className="flex items-center gap-1 text-ink-400">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" /> Fee
          </dt>
          <dd className="mt-0.5 font-bold text-ink-800">
            {formatMoney(policy.fees?.totalCents, policy.fees?.currency)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-ink-400">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Processing
          </dt>
          <dd className="mt-0.5 font-bold text-ink-800">
            {processingLabel(
              policy.processingTimeDays?.min,
              policy.processingTimeDays?.max,
            )}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-ink-400">
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" /> Stay
          </dt>
          <dd className="mt-0.5 font-bold text-ink-800">{stay}</dd>
        </div>
      </dl>

      <div className="mt-4 flex items-center justify-between border-t border-ink-100 pt-3.5">
        <span className="text-xs font-medium text-ink-400">
          {policy.documentCount} document{policy.documentCount === 1 ? '' : 's'} required
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-700">
          View details
          <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
