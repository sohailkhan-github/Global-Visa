import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FilterX,
  FolderKanban,
  RefreshCw,
  Search,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji, formatMoney, labelFor, timeAgo } from '../../lib/format.js';

const STATUS_OPTIONS = [
  'draft',
  'submitted',
  'under_review',
  'additional_info_required',
  'approved',
  'rejected',
  'cancelled',
];

const EMPTY_FILTERS = { status: '', country: '', q: '', assignedTo: '' };

function FilterField({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
        {label}
      </span>
      {children}
    </label>
  );
}

export default function AdminApplications() {
  const { isAdmin } = useAuth();

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], pagination: null });
  const [countries, setCountries] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Debounce the free-text search so we do not fire a request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(filters.q.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.q]);

  useEffect(() => {
    api
      .get('/countries')
      .then((data) => setCountries(data.countries ?? []))
      .catch(() => setCountries([]));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    api
      .get('/admin/users')
      .then((data) =>
        setStaff((data.users ?? []).filter((user) => ['agent', 'admin'].includes(user.role))),
      )
      .catch(() => setStaff([]));
  }, [isAdmin]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.country) params.set('country', filters.country);
    if (filters.assignedTo) params.set('assignedTo', filters.assignedTo);
    if (query) params.set('q', query);
    params.set('page', String(page));
    params.set('limit', '20');

    try {
      const data = await api.get(`/admin/applications?${params.toString()}`);
      setResult({ items: data.items ?? [], pagination: data.pagination });
    } catch (err) {
      setError(err.message || 'Could not load the review queue.');
    } finally {
      setLoading(false);
    }
  }, [filters.status, filters.country, filters.assignedTo, query, page]);

  useEffect(() => {
    load();
  }, [load]);

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
    setQuery('');
    setPage(1);
  }

  const hasFilters = Boolean(filters.status || filters.country || filters.q || filters.assignedTo);
  const pagination = result.pagination;

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Review queue"
        description="Search, triage and assign visa applications across every destination."
        actions={
          <Button variant="ghost" size="sm" onClick={load} loading={loading}>
            {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
          </Button>
        }
      />

      <Card className="mt-6">
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-2 lg:grid-cols-4 sm:p-5">
          <FilterField label="Search">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filters.q}
                onChange={(event) => updateFilter('q', event.target.value)}
                placeholder="Reference, applicant or email"
                className="field-input pl-10"
              />
            </div>
          </FilterField>

          <FilterField label="Status">
            <select
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value)}
              className="field-input"
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {labelFor(status)}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label="Destination">
            <select
              value={filters.country}
              onChange={(event) => updateFilter('country', event.target.value)}
              className="field-input"
            >
              <option value="">All destinations</option>
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label="Assignment">
            <select
              value={filters.assignedTo}
              onChange={(event) => updateFilter('assignedTo', event.target.value)}
              className="field-input"
            >
              <option value="">Anyone</option>
              <option value="me">Assigned to me</option>
              <option value="unassigned">Unassigned</option>
              {isAdmin &&
                staff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} ({member.role})
                  </option>
                ))}
            </select>
          </FilterField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <p className="text-xs font-semibold text-ink-500">
            {pagination
              ? `${pagination.total} application${pagination.total === 1 ? '' : 's'} found`
              : 'Loading applications…'}
          </p>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <FilterX className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
            </Button>
          )}
        </div>

        {loading ? (
          <PageLoader label="Loading review queue…" />
        ) : error ? (
          <div className="border-t border-ink-100 p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : result.items.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No applications match these filters"
            description="Try a different status, destination or search term. New submissions will appear here automatically."
            action={
              hasFilters ? (
                <Button variant="outline" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Reference</th>
                  <th className="px-3 py-2.5 font-semibold">Applicant</th>
                  <th className="px-3 py-2.5 font-semibold">Route</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Fee</th>
                  <th className="px-3 py-2.5 font-semibold">Officer</th>
                  <th className="px-3 py-2.5 font-semibold">Submitted</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {result.items.map((application) => (
                  <tr key={application.id} className="transition hover:bg-ink-50/70">
                    <td className="px-5 py-3 sm:px-6">
                      <Link
                        to={`/admin/applications/${application.id}`}
                        className="font-mono text-xs font-semibold text-ink-700 hover:text-brand-700"
                      >
                        {application.reference}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-ink-400">
                        Created {timeAgo(application.createdAt)}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-ink-800">{application.applicant.fullName}</p>
                      <p className="text-[11px] text-ink-400">{application.applicant.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-700">
                        <span className="text-base">{flagEmoji(application.policy.country.code)}</span>
                        {application.policy.country.name}
                      </span>
                      <span className="text-[11px] text-ink-400">{application.policy.name}</span>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={application.status} />
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-semibold text-ink-700">
                        {formatMoney(application.fee.amountCents, application.fee.currency)}
                      </p>
                      <StatusBadge status={application.paymentStatus} className="mt-1" />
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">
                      {application.assignedAgent?.fullName ?? (
                        <span className="font-semibold text-amber-600">Unassigned</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-500">
                      {application.submittedAt ? timeAgo(application.submittedAt) : 'Not submitted'}
                    </td>
                    <td className="px-5 py-3 text-right sm:px-6">
                      <Link
                        to={`/admin/applications/${application.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:text-brand-800"
                      >
                        Review <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-ink-100 px-4 py-3 sm:px-5">
            <p className="text-xs font-semibold text-ink-500">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={pagination.page <= 1 || loading}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => current + 1)}
                disabled={pagination.page >= pagination.totalPages || loading}
              >
                Next <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
