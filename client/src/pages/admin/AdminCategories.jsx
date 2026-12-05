import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji, formatMoney, processingLabel } from '../../lib/format.js';

export default function AdminCategories() {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/admin/policies?limit=200');
      setPolicies(result.policies ?? []);
    } catch (err) {
      setError(err.message || 'Could not load visa categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(() => {
    const map = new Map();
    for (const policy of policies) {
      if (
        search &&
        !`${policy.visaType} ${policy.name} ${policy.country.name}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        continue;
      }
      const key = policy.visaType;
      const existing = map.get(key) ?? {
        key,
        policies: [],
        countries: new Set(),
        feeTotal: 0,
        minDays: Infinity,
        maxDays: 0,
      };
      existing.policies.push(policy);
      existing.countries.add(policy.country.code);
      existing.feeTotal += policy.fees.totalCents;
      existing.minDays = Math.min(existing.minDays, policy.processingTimeDays.min ?? 0);
      existing.maxDays = Math.max(existing.maxDays, policy.processingTimeDays.max ?? 0);
      map.set(key, existing);
    }
    return [...map.values()]
      .map((category) => ({
        ...category,
        avgFee: Math.round(category.feeTotal / category.policies.length),
        currency: category.policies[0]?.fees.currency ?? 'USD',
        active: category.policies.filter((policy) => policy.isActive).length,
      }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [policies, search]);

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Visa categories"
        description="Group the catalogue by visa type, compare pricing and jump into any policy."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            <Link to="/admin/policies/new" className={buttonClasses({ variant: 'primary' })}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> New policy
            </Link>
          </>
        }
      />

      <Card className="mt-6">
        <div className="border-b border-ink-100 p-4 sm:p-5">
          <label className="block w-full sm:max-w-sm">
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
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Visa type, policy or country"
                className="field-input pl-10"
              />
            </div>
          </label>
        </div>

        {loading ? (
          <PageLoader label="Loading categories…" />
        ) : error ? (
          <div className="p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No visa categories found"
            description="Create a policy to start grouping the catalogue by visa type."
          />
        ) : (
          <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-2">
            {categories.map((category) => (
              <div key={category.key} className="rounded-2xl border border-ink-100 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-extrabold text-ink-900">
                      <Layers className="h-4 w-4 text-brand-600" aria-hidden="true" />
                      <span className="capitalize">{category.key.replace(/-/g, ' ')}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-400">
                      {category.policies.length} policy
                      {category.policies.length === 1 ? '' : 's'} · {category.active} active ·{' '}
                      {category.countries.size} destination
                      {category.countries.size === 1 ? '' : 's'}
                    </p>
                  </div>
                  <span className="rounded-lg bg-ink-50 px-2 py-1 text-[11px] font-bold text-ink-600">
                    {formatMoney(category.avgFee, category.currency)} avg
                  </span>
                </div>

                <p className="mt-2 text-[11px] text-ink-500">
                  Processing {processingLabel(category.minDays, category.maxDays)}
                </p>

                <ul className="mt-3 space-y-1.5">
                  {category.policies.map((policy) => (
                    <li
                      key={policy.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-ink-50/60 px-2.5 py-1.5"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-700">
                        <span>{flagEmoji(policy.country.code)}</span>
                        <span className="truncate">{policy.name}</span>
                        {!policy.isActive && (
                          <span className="rounded bg-ink-200 px-1 py-0.5 text-[9px] font-bold uppercase text-ink-600">
                            inactive
                          </span>
                        )}
                      </span>
                      <Link
                        to={`/admin/policies/${policy.id}`}
                        className="shrink-0 text-[11px] font-bold text-brand-700 hover:underline"
                      >
                        Edit
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
