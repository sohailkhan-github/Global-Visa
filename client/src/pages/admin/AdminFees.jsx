import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Coins,
  PencilLine,
  RefreshCw,
  Save,
  Search,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji, formatMoney } from '../../lib/format.js';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'AED', 'SGD', 'JPY'];

function toMajor(cents) {
  if (cents === null || cents === undefined) return '';
  return (cents / 100).toFixed(2);
}

function toCents(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

export default function AdminFees() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('fees.manage');

  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/admin/policies?limit=200');
      const list = result.policies ?? [];
      setPolicies(list);
      setDrafts(
        Object.fromEntries(
          list.map((policy) => [
            policy.id,
            {
              base: toMajor(policy.fees.baseCents),
              service: toMajor(policy.fees.serviceCents),
              currency: policy.fees.currency,
            },
          ]),
        ),
      );
    } catch (err) {
      setError(err.message || 'Could not load fees.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () =>
      policies.filter((policy) =>
        search
          ? `${policy.name} ${policy.country.name} ${policy.visaType}`
              .toLowerCase()
              .includes(search.toLowerCase())
          : true,
      ),
    [policies, search],
  );

  const summary = useMemo(() => {
    if (policies.length === 0) {
      return { average: 0, service: 0, currency: 'USD', active: 0 };
    }
    const total = policies.reduce((sum, policy) => sum + policy.fees.totalCents, 0);
    const service = policies.reduce((sum, policy) => sum + policy.fees.serviceCents, 0);
    return {
      average: Math.round(total / policies.length),
      service,
      currency: policies[0].fees.currency,
      active: policies.filter((policy) => policy.isActive).length,
    };
  }, [policies]);

  function updateDraft(id, key, value) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], [key]: value },
    }));
  }

  async function save(policy) {
    const draft = drafts[policy.id];
    setSavingId(policy.id);
    try {
      const result = await api.patch(`/admin/policies/${policy.id}`, {
        baseFeeCents: toCents(draft.base),
        serviceFeeCents: toCents(draft.service),
        currency: draft.currency.toUpperCase(),
      });
      setPolicies((current) =>
        current.map((item) => (item.id === policy.id ? result.policy : item)),
      );
      setDrafts((current) => ({
        ...current,
        [policy.id]: {
          base: toMajor(result.policy.fees.baseCents),
          service: toMajor(result.policy.fees.serviceCents),
          currency: result.policy.fees.currency,
        },
      }));
      toast.success(`${policy.name} fees updated.`);
    } catch (err) {
      toast.error(err.message || 'Could not update the fees.');
    } finally {
      setSavingId('');
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Fees & pricing"
        description="Review and adjust application fees, service fees and currency for every visa policy."
        actions={
          <Button variant="ghost" size="sm" onClick={load} loading={loading}>
            {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
          </Button>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Policies</p>
            <Wallet className="h-4 w-4 text-ink-300" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{policies.length}</p>
          <p className="text-[11px] text-ink-400">{summary.active} active</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Average total</p>
            <TrendingUp className="h-4 w-4 text-ink-300" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-brand-700">
            {formatMoney(summary.average, summary.currency)}
          </p>
          <p className="text-[11px] text-ink-400">across all policies</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Service fees</p>
            <Coins className="h-4 w-4 text-ink-300" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-violet-700">
            {formatMoney(summary.service, summary.currency)}
          </p>
          <p className="text-[11px] text-ink-400">total platform revenue</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Currencies</p>
            <Coins className="h-4 w-4 text-ink-300" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">
            {new Set(policies.map((policy) => policy.fees.currency)).size}
          </p>
          <p className="text-[11px] text-ink-400">in use across the catalogue</p>
        </div>
      </div>

      <Card className="mt-5">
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
                placeholder="Policy, country or visa type"
                className="field-input pl-10"
              />
            </div>
          </label>
        </div>

        {loading ? (
          <PageLoader label="Loading fees…" />
        ) : error ? (
          <div className="p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No policies found"
            description="Create a visa policy to configure its fees."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Policy</th>
                  <th className="px-3 py-2.5 font-semibold">Base fee</th>
                  <th className="px-3 py-2.5 font-semibold">Service fee</th>
                  <th className="px-3 py-2.5 font-semibold">Currency</th>
                  <th className="px-3 py-2.5 font-semibold">Total</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {filtered.map((policy) => {
                  const draft = drafts[policy.id] ?? {
                    base: toMajor(policy.fees.baseCents),
                    service: toMajor(policy.fees.serviceCents),
                    currency: policy.fees.currency,
                  };
                  const total = toCents(draft.base) + toCents(draft.service);
                  const dirty =
                    toCents(draft.base) !== policy.fees.baseCents ||
                    toCents(draft.service) !== policy.fees.serviceCents ||
                    draft.currency.toUpperCase() !== policy.fees.currency;

                  return (
                    <tr key={policy.id} className="align-middle">
                      <td className="px-5 py-3 sm:px-6">
                        <div className="flex items-start gap-2">
                          <span className="text-lg leading-none">
                            {flagEmoji(policy.country.code)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink-900">{policy.name}</p>
                            <p className="text-[11px] text-ink-400">
                              {policy.country.name} ·{' '}
                              <span className="font-mono">{policy.visaType}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.base}
                          onChange={(event) => updateDraft(policy.id, 'base', event.target.value)}
                          disabled={!canManage}
                          className="field-input w-28 py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.service}
                          onChange={(event) =>
                            updateDraft(policy.id, 'service', event.target.value)
                          }
                          disabled={!canManage}
                          className="field-input w-28 py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          list="fee-currencies"
                          value={draft.currency}
                          onChange={(event) =>
                            updateDraft(policy.id, 'currency', event.target.value.toUpperCase())
                          }
                          disabled={!canManage}
                          maxLength={3}
                          className="field-input w-20 py-1.5 font-mono text-xs uppercase"
                        />
                      </td>
                      <td className="px-3 py-3 text-xs font-bold text-ink-800">
                        {formatMoney(total, draft.currency || 'USD')}
                      </td>
                      <td className="px-5 py-3 sm:px-6">
                        <div className="flex items-center justify-end gap-1">
                          {canManage && (
                            <Button
                              variant={dirty ? 'primary' : 'outline'}
                              size="sm"
                              disabled={!dirty}
                              loading={savingId === policy.id}
                              onClick={() => save(policy)}
                            >
                              {savingId !== policy.id && (
                                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              Save
                            </Button>
                          )}
                          <Link
                            to={`/admin/policies/${policy.id}`}
                            className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                          >
                            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" /> Policy
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <datalist id="fee-currencies">
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency} />
              ))}
            </datalist>
          </div>
        )}
      </Card>

      {!canManage && (
        <p className="mt-4 text-xs text-ink-500">
          You have read-only access to fees. Ask an administrator for the
          <span className="mx-1 font-mono text-[10px]">fees.manage</span> permission.
        </p>
      )}
    </div>
  );
}
