import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import CountrySelect from './CountrySelect.jsx';
import VisaCard from './VisaCard.jsx';
import Button from './ui/Button.jsx';
import EmptyState from './ui/EmptyState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { flagEmoji } from '../lib/format.js';

const EMPTY_FILTERS = { nationality: '', destination: '', type: '', search: '' };

function paramsToFilters(params) {
  return {
    nationality: params.get('nationality') || '',
    destination: params.get('destination') || '',
    type: params.get('type') || '',
    search: params.get('search') || '',
  };
}

function filtersToParams(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  return params;
}

function SkeletonCard() {
  return (
    <div className="h-64 animate-pulse rounded-2xl border border-ink-100 bg-white p-5">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-ink-100" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-24 rounded bg-ink-100" />
          <div className="h-2.5 w-16 rounded bg-ink-100" />
        </div>
      </div>
      <div className="mt-5 h-4 w-3/4 rounded bg-ink-100" />
      <div className="mt-2 h-3 w-full rounded bg-ink-50" />
      <div className="mt-2 h-3 w-2/3 rounded bg-ink-50" />
      <div className="mt-6 grid grid-cols-3 gap-2 border-t border-ink-100 pt-4">
        <div className="h-8 rounded bg-ink-50" />
        <div className="h-8 rounded bg-ink-50" />
        <div className="h-8 rounded bg-ink-50" />
      </div>
    </div>
  );
}

/**
 * Policy finder: citizenship + destination + visa type + free text.
 * Filters live in the URL so results can be linked to and shared.
 */
export default function VisaFinder() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryKey = searchParams.toString();

  const [filters, setFilters] = useState(() => ({
    ...paramsToFilters(searchParams),
    nationality: searchParams.get('nationality') || user?.nationalityCode || '',
  }));
  const [countries, setCountries] = useState([]);
  const [types, setTypes] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchResults = useCallback(async (nextFilters) => {
    setLoading(true);
    setError('');
    try {
      const params = filtersToParams(nextFilters);
      const result = await api.get(`/policies${params.toString() ? `?${params}` : ''}`);
      setPolicies(result.policies ?? []);
    } catch (err) {
      setError(err.message || 'Could not load visa routes.');
      setPolicies([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reference data is static for the session.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get('/countries?active=true&hasPolicies=true'),
      api.get('/policies/types'),
    ])
      .then(([countryResult, typeResult]) => {
        if (cancelled) return;
        setCountries(countryResult.countries ?? []);
        setTypes(typeResult.types ?? []);
      })
      .catch(() => {
        if (!cancelled) setCountries([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // URL is the source of truth for searches. Fall back to the signed-in
  // applicant's citizenship when no nationality was supplied.
  useEffect(() => {
    const next = paramsToFilters(searchParams);
    if (!next.nationality && user?.nationalityCode) next.nationality = user.nationalityCode;
    setFilters(next);
    fetchResults(next);
    // `queryKey` is the serialised form of `searchParams`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, user?.nationalityCode, fetchResults]);

  const selectedNationality = useMemo(
    () => countries.find((country) => country.code === filters.nationality),
    [countries, filters.nationality],
  );

  function update(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const next = filtersToParams(filters);
    if (next.toString() === queryKey) fetchResults(filters);
    else setSearchParams(next, { replace: true });
  }

  function handleClear() {
    const cleared = { ...EMPTY_FILTERS, nationality: user?.nationalityCode || '' };
    setFilters(cleared);
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  const hasFilters = Boolean(
    filters.nationality || filters.destination || filters.type || filters.search,
  );

  return (
    <div>
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5"
      >
        <div className="mb-4 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink-900">Find the right visa route</h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="finder-nationality" className="field-label">
              Your citizenship
            </label>
            <CountrySelect
              id="finder-nationality"
              countries={countries}
              value={filters.nationality}
              onChange={(value) => update('nationality', value)}
              placeholder="Any citizenship"
            />
          </div>
          <div>
            <label htmlFor="finder-destination" className="field-label">
              Destination
            </label>
            <CountrySelect
              id="finder-destination"
              countries={countries}
              value={filters.destination}
              onChange={(value) => update('destination', value)}
              placeholder="Any destination"
            />
          </div>
          <div>
            <label htmlFor="finder-type" className="field-label">
              Visa type
            </label>
            <select
              id="finder-type"
              value={filters.type}
              onChange={(event) => update('type', event.target.value)}
              className="field-input"
            >
              <option value="">All visa types</option>
              {types.map((item) => (
                <option key={item.visaType} value={item.visaType}>
                  {item.visaType
                    .split('-')
                    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
                    .join(' ')}{' '}
                  ({item.policyCount})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="finder-search" className="field-label">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
              <input
                id="finder-search"
                type="search"
                value={filters.search}
                onChange={(event) => update('search', event.target.value)}
                placeholder="Country or visa name"
                className="field-input pl-10"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-400">
            {selectedNationality
              ? `Eligibility is personalised for ${flagEmoji(selectedNationality.code)} ${selectedNationality.name} passports.`
              : 'Add your citizenship to see personalised eligibility.'}
          </p>
          <div className="flex items-center gap-2">
            {hasFilters && (
              <Button type="button" variant="ghost" size="sm" onClick={handleClear}>
                <X className="h-4 w-4" aria-hidden="true" /> Clear
              </Button>
            )}
            <Button type="submit" size="md" loading={loading}>
              {!loading && <Search className="h-4 w-4" aria-hidden="true" />}
              Search visas
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-6 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-ink-900">
            {loading ? 'Finding routes…' : `${policies.length} visa route${policies.length === 1 ? '' : 's'}`}
          </h3>
          <p className="mt-0.5 text-xs text-ink-400">
            {hasFilters
              ? 'Matching your filters. Rules change — always confirm with the official authority.'
              : 'Showing every active route in the catalogue.'}
          </p>
        </div>
        {!loading && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => fetchResults(filters)}
            aria-label="Refresh results"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
          </Button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      ) : policies.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-ink-200 bg-white">
          <EmptyState
            icon={Compass}
            title="No visa routes match those filters"
            description="Try a different destination or clear the visa type filter. New policies are added regularly."
            action={
              <Button variant="outline" onClick={handleClear}>
                Reset filters
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {policies.map((policy) => {
            const params = new URLSearchParams();
            if (filters.nationality) params.set('nationality', filters.nationality);
            return (
              <VisaCard
                key={policy.id}
                policy={policy}
                to={`/visas/${policy.id}${params.toString() ? `?${params}` : ''}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
