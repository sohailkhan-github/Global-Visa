import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  MailCheck,
  MailX,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';

const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'queued', label: 'Queued' },
  { value: 'sent', label: 'Sent' },
  { value: 'failed', label: 'Failed' },
  { value: 'skipped', label: 'Skipped' },
];

export default function AdminNotifications() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({});
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 });
  const [resending, setResending] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(filters.page),
        limit: '25',
      });
      if (filters.search) params.set('search', filters.search);
      if (filters.status) params.set('status', filters.status);
      const result = await api.get(`/admin/email-notifications?${params.toString()}`);
      setItems(result.items ?? []);
      setStats(result.stats ?? {});
      setPagination(result.pagination ?? { page: 1, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isAdmin) return;
    api
      .get('/admin/email-notifications/settings')
      .then((data) => setSettings(data.settings))
      .catch(() => setSettings(null));
  }, [isAdmin]);

  async function resend(item) {
    setResending(item.id);
    try {
      await api.post(`/admin/email-notifications/${item.id}/resend`);
      toast.success('Email queued for resend.');
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not resend the email.');
    } finally {
      setResending('');
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Notifications"
        description="Delivery log for status-change emails, with retry controls and transport configuration."
        actions={
          <Button variant="ghost" size="sm" onClick={load} loading={loading}>
            {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
          </Button>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { key: 'sent', label: 'Sent', icon: MailCheck, tone: 'text-emerald-700' },
          { key: 'queued', label: 'Queued', icon: Send, tone: 'text-amber-700' },
          { key: 'failed', label: 'Failed', icon: MailX, tone: 'text-rose-700' },
          { key: 'skipped', label: 'Skipped', icon: Bell, tone: 'text-ink-700' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.key} className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">
                  {item.label}
                </p>
                <Icon className="h-4 w-4 text-ink-300" aria-hidden="true" />
              </div>
              <p className={`mt-1 text-2xl font-extrabold ${item.tone}`}>
                {stats[item.key] ?? 0}
              </p>
            </div>
          );
        })}
      </div>

      {isAdmin && settings && (
        <Card className="mt-5">
          <CardHeader
            title="Email transport"
            description="Configuration is read from the server environment. Secrets are never exposed."
          />
          <CardBody className="grid gap-3 text-xs sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl bg-ink-50 p-3">
              <p className="font-bold uppercase tracking-wide text-ink-400">Transport</p>
              <p className="mt-1 font-mono text-ink-800">{settings.transport}</p>
            </div>
            <div className="rounded-xl bg-ink-50 p-3">
              <p className="font-bold uppercase tracking-wide text-ink-400">Enabled</p>
              <p className="mt-1 font-mono text-ink-800">{String(settings.enabled)}</p>
            </div>
            <div className="rounded-xl bg-ink-50 p-3">
              <p className="font-bold uppercase tracking-wide text-ink-400">From</p>
              <p className="mt-1 truncate font-mono text-ink-800">{settings.from}</p>
            </div>
            <div className="rounded-xl bg-ink-50 p-3">
              <p className="font-bold uppercase tracking-wide text-ink-400">Routing mailbox</p>
              <p className="mt-1 truncate font-mono text-ink-800">{settings.routingAddress}</p>
            </div>
          </CardBody>
        </Card>
      )}

      <Card className="mt-5">
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-[1fr_180px_auto] sm:items-end sm:p-5">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Search
            </span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filters.search}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))
                }
                placeholder="Recipient, subject or reference"
                className="field-input pl-10"
              />
            </div>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Status
            </span>
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))
              }
              className="field-input"
            >
              {STATUSES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <p className="pb-2 text-xs text-ink-500">
            {pagination.total} email{pagination.total === 1 ? '' : 's'}
          </p>
        </div>

        {loading ? (
          <PageLoader label="Loading notifications…" />
        ) : error ? (
          <div className="p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications found"
            description="Status-change emails will appear here as applications move through review."
          />
        ) : (
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Recipient</th>
                  <th className="px-3 py-2.5 font-semibold">Audience</th>
                  <th className="px-3 py-2.5 font-semibold">Subject</th>
                  <th className="px-3 py-2.5 font-semibold">Application</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Created</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-ink-50/70">
                    <td className="px-5 py-3 sm:px-6">
                      <p className="font-semibold text-ink-900">
                        {item.recipientName || item.recipientEmail}
                      </p>
                      <p className="text-[11px] text-ink-400">{item.recipientEmail}</p>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={item.audience} />
                    </td>
                    <td className="max-w-[260px] px-3 py-3">
                      <p className="truncate text-xs text-ink-700">{item.subject}</p>
                      {item.error && (
                        <p className="mt-0.5 truncate text-[11px] text-rose-600">{item.error}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {item.applicationId ? (
                        <Link
                          to={`/admin/applications/${item.applicationId}`}
                          className="font-semibold text-brand-700 hover:underline"
                        >
                          {item.applicationReference || 'View'}
                        </Link>
                      ) : (
                        <span className="text-ink-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={item.status} />
                      {item.attempts > 0 && (
                        <p className="mt-0.5 text-[10px] text-ink-400">
                          {item.attempts} attempt{item.attempts === 1 ? '' : 's'}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-500">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-5 py-3 text-right sm:px-6">
                      {isAdmin ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={resending === item.id}
                          onClick={() => resend(item)}
                        >
                          {resending !== item.id && (
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Resend
                        </Button>
                      ) : (
                        <Settings2 className="ml-auto h-3.5 w-3.5 text-ink-300" aria-hidden="true" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ink-100 px-5 py-3 text-xs text-ink-500">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
