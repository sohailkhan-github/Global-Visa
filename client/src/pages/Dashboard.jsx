import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  CreditCard,
  FileWarning,
  FolderOpen,
  Plus,
  RefreshCw,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Button, { buttonClasses } from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import {
  flagEmoji,
  formatMoney,
  labelFor,
  timeAgo,
} from '../lib/format.js';
import { cn } from '../lib/cn.js';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Drafts' },
  { key: 'submitted', label: 'Pending review' },
  { key: 'under_review', label: 'Under review' },
  { key: 'additional_info_required', label: 'Action needed' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
];

function StatCard({ icon: Icon, label, value, tone = 'brand', hint }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between">
        <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tones[tone])}>
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <span className="text-2xl font-extrabold tracking-tight text-ink-900">{value}</span>
      </div>
      <p className="mt-3 text-sm font-bold text-ink-800">{label}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-400">{hint}</p>}
    </div>
  );
}

function ApplicationCard({ application }) {
  const rejected = application.rejectedDocumentCount > 0;
  const needsPayment =
    application.paymentStatus === 'unpaid' && application.status === 'draft';
  return (
    <Link
      to={
        needsPayment
          ? `/applications/${application.id}/pay`
          : `/applications/${application.id}`
      }
      className="group block rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-2xl">
            {flagEmoji(application.policy.country.code)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-extrabold text-ink-900 group-hover:text-brand-800">
                {application.policy.country.name}
              </p>
              <StatusBadge status={application.status} />
              {application.paymentStatus === 'unpaid' && application.status === 'draft' && (
                <StatusBadge status="unpaid" />
              )}
            </div>
            <p className="mt-0.5 truncate text-sm font-medium text-ink-600">
              {application.policy.name}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-ink-400">
              <span className="font-mono font-semibold text-ink-500">{application.reference}</span>
              <span aria-hidden="true">·</span>
              <span>{application.documentCount} document{application.documentCount === 1 ? '' : 's'}</span>
              <span aria-hidden="true">·</span>
              <span>{formatMoney(application.fee.amountCents, application.fee.currency)}</span>
              <span aria-hidden="true">·</span>
              <span>Updated {timeAgo(application.updatedAt)}</span>
            </p>
            {rejected && (
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                <FileWarning className="h-3 w-3" aria-hidden="true" />
                {application.rejectedDocumentCount} document
                {application.rejectedDocumentCount === 1 ? '' : 's'} need attention
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 self-end text-xs font-bold text-brand-700 sm:self-center">
          {needsPayment ? (
            <>
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              Pay fee
            </>
          ) : (
            <>
              Open
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </>
          )}
        </span>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/applications?limit=100');
      setApplications(result.items ?? []);
    } catch (err) {
      setError(err.message || 'Could not load your applications.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(() => {
    const base = { all: applications.length };
    for (const application of applications) {
      base[application.status] = (base[application.status] ?? 0) + 1;
    }
    return base;
  }, [applications]);

  const filtered = useMemo(
    () =>
      tab === 'all'
        ? applications
        : applications.filter((application) => application.status === tab),
    [applications, tab],
  );

  const inReview = applications.filter((application) =>
    ['submitted', 'under_review'].includes(application.status),
  ).length;
  const approved = applications.filter((application) => application.status === 'approved').length;
  const attention = applications.filter((application) =>
    ['additional_info_required', 'rejected'].includes(application.status),
  ).length;

  const firstName = user?.fullName?.split(' ')[0] ?? 'there';

  return (
    <div className="container-page py-8 lg:py-10">
      <PageHeader
        eyebrow="Applicant dashboard"
        title={`Hello, ${firstName}`}
        description="Track your visa applications, complete drafts and respond to requests from the review team."
        actions={
          <Link to="/" className={buttonClasses({ variant: 'primary', size: 'md' })}>
            <Plus className="h-4 w-4" aria-hidden="true" /> New application
          </Link>
        }
      />

      {!user?.nationalityCode && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Add your citizenship to your profile so we can check your eligibility for each
              destination.
            </p>
          </div>
          <Link to="/profile" className={buttonClasses({ variant: 'outline', size: 'sm', className: 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100' })}>
            Complete profile
          </Link>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={ClipboardList}
          label="Total applications"
          value={applications.length}
          hint="Across all visa routes"
        />
        <StatCard
          icon={Timer}
          label="In review"
          value={inReview}
          tone="amber"
          hint="Submitted or under review"
        />
        <StatCard
          icon={CheckCircle2}
          label="Approved"
          value={approved}
          tone="emerald"
          hint="Ready for travel"
        />
        <StatCard
          icon={ShieldCheck}
          label="Needs attention"
          value={attention}
          tone="rose"
          hint="Information requests or rejections"
        />
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink-900">Your applications</h2>
        <Button variant="ghost" size="sm" onClick={load} loading={loading}>
          {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          Refresh
        </Button>
      </div>

      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-2 scrollbar-thin" role="tablist" aria-label="Filter applications">
        {TABS.map((item) => {
          const count = counts[item.key] ?? 0;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition',
                active
                  ? 'bg-ink-900 text-white shadow-sm'
                  : 'bg-white text-ink-500 ring-1 ring-inset ring-ink-200 hover:bg-ink-50 hover:text-ink-800',
              )}
            >
              {item.label}
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px]',
                  active ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-500',
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <PageLoader label="Loading your applications…" />
      ) : error ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            Try again
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-ink-200 bg-white">
          <EmptyState
            icon={tab === 'all' ? FolderOpen : Compass}
            title={tab === 'all' ? 'No applications yet' : `No applications in “${labelFor(tab)}”`}
            description={
              tab === 'all'
                ? 'Explore visa routes for your destination and start your first application.'
                : 'Try another status filter, or start a new application.'
            }
            action={
              tab === 'all' ? (
                <Link to="/" className={buttonClasses({ variant: 'primary' })}>
                  <Compass className="h-4 w-4" aria-hidden="true" /> Find a visa
                </Link>
              ) : (
                <Button variant="outline" onClick={() => setTab('all')}>
                  Show all applications
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filtered.map((application) => (
            <ApplicationCard key={application.id} application={application} />
          ))}
        </div>
      )}
    </div>
  );
}
