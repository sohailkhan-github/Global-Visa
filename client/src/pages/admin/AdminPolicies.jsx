import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  PencilLine,
  Power,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji, flyerUrl, formatDate, formatMoney, processingLabel } from '../../lib/format.js';

const ACTIVE_OPTIONS = [
  { value: '', label: 'All policies' },
  { value: 'true', label: 'Active only' },
  { value: 'false', label: 'Inactive only' },
];

export default function AdminPolicies() {
  const toast = useToast();

  const [policies, setPolicies] = useState([]);
  const [countries, setCountries] = useState([]);
  const [filters, setFilters] = useState({ search: '', country: '', active: '' });
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(filters.search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    api
      .get('/admin/countries')
      .then((data) => setCountries(data.countries ?? []))
      .catch(() => setCountries([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (query) params.set('search', query);
    if (filters.country) params.set('country', filters.country);
    if (filters.active) params.set('active', filters.active);
    params.set('limit', '200');

    try {
      const data = await api.get(`/admin/policies?${params.toString()}`);
      setPolicies(data.policies ?? []);
    } catch (err) {
      setError(err.message || 'Could not load the policy catalogue.');
    } finally {
      setLoading(false);
    }
  }, [query, filters.country, filters.active]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleActive(policy) {
    setTogglingId(policy.id);
    try {
      const result = await api.patch(`/admin/policies/${policy.id}`, {
        isActive: !policy.isActive,
      });
      setPolicies((current) =>
        current.map((item) => (item.id === policy.id ? result.policy : item)),
      );
      toast.success(
        result.policy.isActive
          ? `${policy.name} is now accepting applications.`
          : `${policy.name} has been deactivated.`,
      );
    } catch (err) {
      toast.error(err.message || 'Could not update the policy.');
    } finally {
      setTogglingId(null);
    }
  }

  const hasFilters = Boolean(filters.search || filters.country || filters.active);

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Visa policies"
        description="Publish dynamic requirements, fees and eligibility rules for every destination."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            <Link to="/admin/policies/new" className={buttonClasses({ variant: 'primary', size: 'md' })}>
              <FilePlus2 className="h-4 w-4" aria-hidden="true" /> New policy
            </Link>
          </>
        }
      />

      <Card className="mt-6">
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-2 lg:grid-cols-4 sm:p-5">
          <label className="block lg:col-span-2">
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
                  setFilters((current) => ({ ...current, search: event.target.value }))
                }
                placeholder="Policy, destination or visa type"
                className="field-input pl-10"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Destination
            </span>
            <select
              value={filters.country}
              onChange={(event) =>
                setFilters((current) => ({ ...current, country: event.target.value }))
              }
              className="field-input"
            >
              <option value="">All destinations</option>
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Status
            </span>
            <select
              value={filters.active}
              onChange={(event) =>
                setFilters((current) => ({ ...current, active: event.target.value }))
              }
              className="field-input"
            >
              {ACTIVE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <p className="text-xs font-semibold text-ink-500">
            {policies.length} polic{policies.length === 1 ? 'y' : 'ies'}
            {hasFilters ? ' matching your filters' : ' in the catalogue'}
          </p>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilters({ search: '', country: '', active: '' })}
            >
              Clear filters
            </Button>
          )}
        </div>

        {loading ? (
          <PageLoader label="Loading policies…" />
        ) : error ? (
          <div className="border-t border-ink-100 p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : policies.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title="No policies found"
            description={
              hasFilters
                ? 'Try another destination or search term.'
                : 'Create the first visa policy to start accepting applications.'
            }
            action={
              hasFilters ? (
                <Button
                  variant="outline"
                  onClick={() => setFilters({ search: '', country: '', active: '' })}
                >
                  Clear filters
                </Button>
              ) : (
                <Link to="/admin/policies/new" className={buttonClasses({ variant: 'primary' })}>
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" /> New policy
                </Link>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Route</th>
                  <th className="px-3 py-2.5 font-semibold">Fee</th>
                  <th className="px-3 py-2.5 font-semibold">Processing</th>
                  <th className="px-3 py-2.5 font-semibold">Requirements</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Updated</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {policies.map((policy) => (
                  <tr key={policy.id} className="transition hover:bg-ink-50/70">
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-start gap-2.5">
                        {policy.flyer?.url ? (
                          <img
                            src={flyerUrl(policy.flyer)}
                            alt={`${policy.name} flyer`}
                            loading="lazy"
                            className="h-10 w-10 shrink-0 rounded-lg border border-ink-100 object-cover"
                          />
                        ) : (
                          <span className="text-lg leading-none">{flagEmoji(policy.country.code)}</span>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-ink-900">{policy.name}</p>
                          <p className="text-[11px] text-ink-400">
                            {flagEmoji(policy.country.code)} {policy.country.name} ·{' '}
                            <span className="font-mono">{policy.visaType}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-semibold text-ink-700">
                        {formatMoney(policy.fees.totalCents, policy.fees.currency)}
                      </p>
                      <p className="text-[11px] text-ink-400">
                        base {formatMoney(policy.fees.baseCents, policy.fees.currency)}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">
                      {processingLabel(
                        policy.processingTimeDays.min,
                        policy.processingTimeDays.max,
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">
                      <p>
                        {policy.requirements?.sections?.length ?? 0} section
                        {(policy.requirements?.sections?.length ?? 0) === 1 ? '' : 's'}
                      </p>
                      <p className="text-[11px] text-ink-400">
                        {policy.documentCount} document{policy.documentCount === 1 ? '' : 's'}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={policy.isActive ? 'active' : 'inactive'} />
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-500">
                      {formatDate(policy.updatedAt)}
                      <p className="text-[11px] text-ink-400">v{policy.version}</p>
                    </td>
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/admin/policies/${policy.id}`}
                          className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                        >
                          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleActive(policy)}
                          loading={togglingId === policy.id}
                          className={policy.isActive ? 'text-rose-600 hover:bg-rose-50' : ''}
                        >
                          {togglingId !== policy.id && (
                            <Power className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {policy.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
