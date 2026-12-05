import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarRange,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  TrendingUp,
  UsersRound,
  Wallet,
  XCircle,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji, formatMoney, labelFor } from '../../lib/format.js';
import { cn } from '../../lib/cn.js';

function Metric({ icon: Icon, label, value, hint, tone = 'text-ink-900' }) {
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">{label}</p>
        <Icon className="h-4 w-4 text-ink-300" aria-hidden="true" />
      </div>
      <p className={`mt-1 text-2xl font-extrabold tracking-tight ${tone}`}>{value}</p>
      {hint && <p className="text-[11px] text-ink-400">{hint}</p>}
    </div>
  );
}

const STATUS_ORDER = [
  'draft',
  'submitted',
  'under_review',
  'additional_info_required',
  'approved',
  'rejected',
  'cancelled',
];

export default function AdminReports() {
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState({ from: '', to: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (range.from) params.set('from', new Date(`${range.from}T00:00:00`).toISOString());
      if (range.to) params.set('to', new Date(`${range.to}T23:59:59`).toISOString());
      const result = await api.get(`/admin/reports?${params.toString()}`);
      setReports(result.reports);
    } catch (err) {
      setError(err.message || 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = reports?.totals ?? {};
  const statuses = reports?.statuses ?? {};
  const revenue = [...(reports?.revenue ?? [])].reverse();
  const maxRevenue = Math.max(1, ...revenue.map((row) => row.revenueCents));
  const totalStatus = STATUS_ORDER.reduce((sum, status) => sum + (statuses[status] ?? 0), 0) || 1;

  return (
    <div>
      <PageHeader
        eyebrow="Insights"
        title="Reports & analytics"
        description="Application volume, revenue, processing performance and destination demand."
        actions={
          <Button variant="ghost" size="sm" onClick={load} loading={loading}>
            {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
          </Button>
        }
      />

      <Card className="mt-5">
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block sm:w-48">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              From
            </span>
            <input
              type="date"
              value={range.from}
              onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))}
              className="field-input"
            />
          </label>
          <label className="block sm:w-48">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              To
            </span>
            <input
              type="date"
              value={range.to}
              onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))}
              className="field-input"
            />
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRange({ from: '', to: '' })}
            disabled={!range.from && !range.to}
          >
            <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" /> All time
          </Button>
        </CardBody>
      </Card>

      {loading ? (
        <PageLoader label="Loading reports…" />
      ) : error ? (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              icon={FileText}
              label="Applications"
              value={totals.applications ?? 0}
              hint={`${totals.paid ?? 0} paid`}
            />
            <Metric
              icon={Wallet}
              label="Revenue"
              value={formatMoney(totals.revenueCents ?? 0)}
              hint="paid application fees"
              tone="text-emerald-700"
            />
            <Metric
              icon={TrendingUp}
              label="Approval rate"
              value={totals.approvalRate == null ? '—' : `${totals.approvalRate}%`}
              hint={`${totals.approved ?? 0} approved · ${totals.rejected ?? 0} rejected`}
              tone="text-brand-700"
            />
            <Metric
              icon={Clock}
              label="Avg processing"
              value={totals.avgProcessingDays == null ? '—' : `${totals.avgProcessingDays}d`}
              hint="from submission to decision"
              tone="text-violet-700"
            />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader title="Monthly revenue" description="Paid fees by application month." />
              <CardBody>
                {revenue.length === 0 ? (
                  <p className="py-6 text-center text-sm text-ink-500">No data in this range.</p>
                ) : (
                  <div className="flex h-52 items-end gap-2">
                    {revenue.map((row) => (
                      <div key={row.month} className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex w-full flex-1 items-end">
                          <div
                            className="w-full rounded-t-lg bg-gradient-to-t from-brand-700 to-brand-400 transition-all"
                            style={{
                              height: `${Math.max(4, (row.revenueCents / maxRevenue) * 100)}%`,
                            }}
                            title={`${formatMoney(row.revenueCents)} · ${row.applications} applications`}
                          />
                        </div>
                        <span className="text-[10px] font-semibold text-ink-400">
                          {row.month.slice(2)}
                        </span>
                        <span className="text-[10px] text-ink-500">
                          {formatMoney(row.revenueCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Application pipeline" description="Current status distribution." />
              <CardBody className="space-y-2.5">
                {STATUS_ORDER.map((status) => {
                  const count = statuses[status] ?? 0;
                  const percent = Math.round((count / totalStatus) * 100);
                  return (
                    <div key={status}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink-700">{labelFor(status)}</span>
                        <span className="text-ink-400">
                          {count} · {percent}%
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-100">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            ['approved'].includes(status)
                              ? 'bg-emerald-500'
                              : ['rejected', 'cancelled'].includes(status)
                                ? 'bg-rose-400'
                                : ['under_review', 'submitted'].includes(status)
                                  ? 'bg-sky-500'
                                  : 'bg-amber-400',
                          )}
                          style={{ width: `${Math.max(percent, count ? 2 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardBody>
            </Card>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader title="Top destinations" description="Demand and revenue by country." />
              <CardBody className="p-0">
                {(reports?.destinations ?? []).length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-ink-500">
                    No destination data in this range.
                  </p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                        <th className="px-5 py-2.5 font-semibold">Destination</th>
                        <th className="px-3 py-2.5 font-semibold">Applications</th>
                        <th className="px-5 py-2.5 text-right font-semibold">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-100">
                      {reports.destinations.map((row) => (
                        <tr key={row.countryCode}>
                          <td className="px-5 py-2.5 text-xs font-semibold text-ink-800">
                            {flagEmoji(row.countryCode)} {row.countryName}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-ink-600">{row.applications}</td>
                          <td className="px-5 py-2.5 text-right text-xs font-semibold text-ink-800">
                            {formatMoney(row.revenueCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardBody>
            </Card>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <Card>
                <CardBody>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-400">
                    <UsersRound className="h-3.5 w-3.5" aria-hidden="true" /> Accounts
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {['applicant', 'agent', 'admin'].map((role) => (
                      <span
                        key={role}
                        className="rounded-lg bg-ink-50 px-2.5 py-1 text-xs font-semibold capitalize text-ink-700"
                      >
                        {role}: {reports?.users?.[role] ?? 0}
                      </span>
                    ))}
                  </div>
                </CardBody>
              </Card>
              <Card>
                <CardBody>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-400">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" /> Content
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {['published', 'in_review', 'scheduled', 'draft'].map((status) => (
                      <span
                        key={status}
                        className="rounded-lg bg-ink-50 px-2.5 py-1 text-xs font-semibold text-ink-700"
                      >
                        {labelFor(status)}: {reports?.content?.[status] ?? 0}
                      </span>
                    ))}
                  </div>
                </CardBody>
              </Card>
            </div>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-ink-400">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            {totals.approved ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-ink-300" aria-hidden="true" />
            )}
            Metrics are computed live from applications, users and content entries.
          </p>
        </>
      )}
    </div>
  );
}
