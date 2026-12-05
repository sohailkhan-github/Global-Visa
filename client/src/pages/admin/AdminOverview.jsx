import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  Globe2,
  RefreshCw,
  SlidersHorizontal,
  Timer,
  UsersRound,
  Wallet,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji, formatMoney, labelFor, timeAgo, toneFor } from '../../lib/format.js';
import { cn } from '../../lib/cn.js';

const PIPELINE = [
  'draft',
  'submitted',
  'under_review',
  'additional_info_required',
  'approved',
  'rejected',
  'cancelled',
];

function Metric({ icon: Icon, label, value, hint, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    sky: 'bg-sky-50 text-sky-700',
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

export default function AdminOverview() {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/admin/stats');
      setStats(result.stats);
    } catch (err) {
      setError(err.message || 'Could not load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <PageLoader label="Loading operations overview…" />;

  if (error || !stats) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        <p>{error || 'Statistics unavailable.'}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  const maxPipeline = Math.max(1, ...PIPELINE.map((status) => stats.statusCounts[status] ?? 0));

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Review dashboard"
        description="Monitor the application pipeline, workload and policy catalogue at a glance."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            <Link to="/admin/applications" className={buttonClasses({ variant: 'primary', size: 'md' })}>
              <FolderKanban className="h-4 w-4" aria-hidden="true" /> Review queue
            </Link>
          </>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Metric
          icon={ClipboardList}
          label="Total applications"
          value={stats.totals.applications}
          hint={`${stats.totals.paidApplications} paid`}
        />
        <Metric
          icon={Timer}
          label="Pending review"
          value={stats.totals.pendingReview}
          tone="amber"
          hint="Submitted, in review or awaiting info"
        />
        <Metric
          icon={CheckCircle2}
          label="Approved"
          value={stats.statusCounts.approved}
          tone="emerald"
          hint="Decisions issued"
        />
        <Metric
          icon={UsersRound}
          label="Applicants"
          value={stats.totals.applicants}
          tone="sky"
          hint="Registered accounts"
        />
        <Metric
          icon={SlidersHorizontal}
          label="Active policies"
          value={stats.totals.policies}
          hint={`${stats.totals.countries} active countries`}
        />
        <Metric
          icon={Wallet}
          label="Recorded fees"
          value={formatMoney(stats.totals.revenueCents, 'USD')}
          tone="emerald"
          hint="Mixed currencies — demo sum"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader
            title="Pipeline"
            description="Applications by current status."
            action={
              <Link to="/admin/applications" className="text-xs font-bold text-brand-700 hover:text-brand-800">
                View all
              </Link>
            }
          />
          <CardBody className="space-y-3">
            {PIPELINE.map((status) => {
              const count = stats.statusCounts[status] ?? 0;
              return (
                <div key={status} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 text-xs font-semibold text-ink-600">
                    {labelFor(status)}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-100">
                    <div
                      className={cn('h-full rounded-full', toneFor(status).split(' ')[0].replace('bg-', 'bg-'))}
                      style={{ width: `${Math.round((count / maxPipeline) * 100)}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-xs font-bold text-ink-800">
                    {count}
                  </span>
                </div>
              );
            })}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Top destinations" description="By application volume." />
          <CardBody>
            {stats.topDestinations.length === 0 ? (
              <p className="text-sm text-ink-500">No applications yet.</p>
            ) : (
              <ul className="space-y-3">
                {stats.topDestinations.map((destination) => {
                  const max = Math.max(1, ...stats.topDestinations.map((item) => item.count));
                  return (
                    <li key={destination.code} className="flex items-center gap-3">
                      <span className="text-lg">{flagEmoji(destination.code)}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-bold text-ink-800">{destination.name}</p>
                          <span className="text-[11px] font-bold text-ink-500">{destination.count}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${Math.round((destination.count / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Recent applications"
          description="Latest activity across all visa routes."
          action={
            <Link to="/admin/applications" className="text-xs font-bold text-brand-700 hover:text-brand-800">
              Open queue
            </Link>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                <th className="px-5 py-2.5 font-semibold sm:px-6">Reference</th>
                <th className="px-3 py-2.5 font-semibold">Applicant</th>
                <th className="px-3 py-2.5 font-semibold">Route</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Created</th>
                <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {stats.recentApplications.map((application) => (
                <tr key={application.id} className="transition hover:bg-ink-50/70">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-ink-700 sm:px-6">
                    {application.reference}
                  </td>
                  <td className="px-3 py-3 text-ink-800">{application.applicantName}</td>
                  <td className="px-3 py-3">
                    <span className="flex items-center gap-1.5 text-xs text-ink-600">
                      <span className="text-base">{flagEmoji(application.countryCode)}</span>
                      {application.countryName}
                    </span>
                    <span className="text-[11px] text-ink-400">{application.policyName}</span>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={application.status} />
                  </td>
                  <td className="px-3 py-3 text-xs text-ink-500">{timeAgo(application.createdAt)}</td>
                  <td className="px-5 py-3 text-right sm:px-6">
                    <Link
                      to={`/admin/applications/${application.id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:text-brand-800"
                    >
                      Open <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          to="/admin/applications"
          className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition hover:border-brand-200"
        >
          <FolderKanban className="h-5 w-5 text-brand-700" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold text-ink-900">Review applications</p>
          <p className="mt-0.5 text-xs text-ink-500">Triage, assign and decide cases.</p>
        </Link>
        {isAdmin ? (
          <>
            <Link
              to="/admin/policies"
              className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition hover:border-brand-200"
            >
              <SlidersHorizontal className="h-5 w-5 text-brand-700" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold text-ink-900">Manage visa policies</p>
              <p className="mt-0.5 text-xs text-ink-500">Edit requirements and fees live.</p>
            </Link>
            <Link
              to="/admin/countries"
              className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition hover:border-brand-200"
            >
              <Globe2 className="h-5 w-5 text-brand-700" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold text-ink-900">Manage countries</p>
              <p className="mt-0.5 text-xs text-ink-500">Add destinations and control availability.</p>
            </Link>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50 p-5 text-xs text-ink-500 sm:col-span-2">
            Policy and country management are restricted to administrators. Contact an
            administrator if a route needs updating.
          </div>
        )}
      </div>
    </div>
  );
}
