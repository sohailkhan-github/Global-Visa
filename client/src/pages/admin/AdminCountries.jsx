import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Globe2,
  PencilLine,
  Plus,
  Power,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji } from '../../lib/format.js';

const EMPTY_COUNTRY = { code: '', name: '', region: '', isActive: true };

export default function AdminCountries() {
  const toast = useToast();

  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [togglingCode, setTogglingCode] = useState(null);

  const [editor, setEditor] = useState(null); // null | { mode: 'create' | 'edit', code? }
  const [form, setForm] = useState(EMPTY_COUNTRY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/admin/countries');
      setCountries(data.countries ?? []);
    } catch (err) {
      setError(err.message || 'Could not load countries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return countries.filter((country) => {
      if (activeFilter === 'active' && !country.isActive) return false;
      if (activeFilter === 'inactive' && country.isActive) return false;
      if (!term) return true;
      return (
        country.name.toLowerCase().includes(term) ||
        country.code.toLowerCase().includes(term) ||
        (country.region ?? '').toLowerCase().includes(term)
      );
    });
  }, [countries, search, activeFilter]);

  const activeCount = countries.filter((country) => country.isActive).length;
  const coveredCount = countries.filter((country) => country.policyCount > 0).length;

  function openCreate() {
    setEditor({ mode: 'create' });
    setForm(EMPTY_COUNTRY);
    setFormError('');
  }

  function openEdit(country) {
    setEditor({ mode: 'edit', code: country.code });
    setForm({
      code: country.code,
      name: country.name,
      region: country.region ?? '',
      isActive: country.isActive,
    });
    setFormError('');
  }

  async function handleSave() {
    const code = form.code.trim().toUpperCase();
    const name = form.name.trim();

    if (!/^[A-Z]{2}$/.test(code)) {
      setFormError('Use a 2-letter ISO country code, e.g. FR.');
      return;
    }
    if (name.length < 2) {
      setFormError('Enter the country name.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editor.mode === 'create') {
        const result = await api.post('/admin/countries', {
          code,
          name,
          region: form.region.trim() || null,
          isActive: form.isActive,
        });
        setCountries((current) =>
          [...current, { ...result.country, policyCount: 0 }].sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
        );
        toast.success(`${name} added to the catalogue.`);
      } else {
        const result = await api.patch(`/admin/countries/${code}`, {
          name,
          region: form.region.trim() || null,
          isActive: form.isActive,
        });
        setCountries((current) =>
          current.map((country) =>
            country.code === code ? { ...country, ...result.country } : country,
          ),
        );
        toast.success(`${name} updated.`);
      }
      setEditor(null);
    } catch (err) {
      setFormError(err.message || 'The country could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(country) {
    setTogglingCode(country.code);
    try {
      const result = await api.patch(`/admin/countries/${country.code}`, {
        isActive: !country.isActive,
      });
      setCountries((current) =>
        current.map((item) =>
          item.code === country.code ? { ...item, ...result.country } : item,
        ),
      );
      toast.success(
        result.country.isActive
          ? `${country.name} is now available to applicants.`
          : `${country.name} has been deactivated.`,
      );
    } catch (err) {
      toast.error(err.message || 'Could not update the country.');
    } finally {
      setTogglingCode(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Countries"
        description="Control which destinations appear in the visa finder and can host policies."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add country
            </Button>
          </>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Catalogue</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink-900">
            {countries.length}
          </p>
          <p className="text-[11px] text-ink-400">destinations configured</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Active</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-emerald-700">
            {activeCount}
          </p>
          <p className="text-[11px] text-ink-400">visible to applicants</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">
            With policies
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-brand-700">
            {coveredCount}
          </p>
          <p className="text-[11px] text-ink-400">ready to accept applications</p>
        </div>
      </div>

      <Card className="mt-5">
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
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
                placeholder="Country, code or region"
                className="field-input pl-10"
              />
            </div>
          </label>

          <label className="block w-full sm:w-48">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Availability
            </span>
            <select
              value={activeFilter}
              onChange={(event) => setActiveFilter(event.target.value)}
              className="field-input"
            >
              <option value="">All countries</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </label>
        </div>

        <div className="px-4 py-3 text-xs font-semibold text-ink-500 sm:px-5">
          {filtered.length} of {countries.length} countries shown
        </div>

        {loading ? (
          <PageLoader label="Loading countries…" />
        ) : error ? (
          <div className="border-t border-ink-100 p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Globe2}
            title="No countries found"
            description="Try a different search term or add a new destination to the catalogue."
            action={
              <Button variant="outline" onClick={() => { setSearch(''); setActiveFilter(''); }}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Country</th>
                  <th className="px-3 py-2.5 font-semibold">Region</th>
                  <th className="px-3 py-2.5 font-semibold">Policies</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {filtered.map((country) => (
                  <tr key={country.code} className="transition hover:bg-ink-50/70">
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-center gap-3">
                        <span className="text-xl leading-none">{flagEmoji(country.code)}</span>
                        <div>
                          <p className="font-semibold text-ink-900">{country.name}</p>
                          <p className="font-mono text-[11px] font-semibold text-ink-400">
                            {country.code}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">{country.region || '—'}</td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-bold text-ink-600">
                        <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                        {country.policyCount ?? 0}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={country.isActive ? 'active' : 'inactive'} />
                    </td>
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(country)}>
                          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleActive(country)}
                          loading={togglingCode === country.code}
                          className={country.isActive ? 'text-rose-600 hover:bg-rose-50' : ''}
                        >
                          {togglingCode !== country.code && (
                            <Power className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {country.isActive ? 'Deactivate' : 'Activate'}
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

      <Modal
        open={Boolean(editor)}
        title={editor?.mode === 'edit' ? 'Edit country' : 'Add country'}
        description={
          editor?.mode === 'edit'
            ? 'Update the display name, region or availability. Country codes cannot be changed.'
            : 'Add an ISO country so policies and applicants can reference it.'
        }
        onClose={() => !saving && setEditor(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditor(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editor?.mode === 'edit' ? 'Save changes' : 'Add country'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[110px_1fr]">
            <label className="block">
              <span className="field-label">Code</span>
              <input
                type="text"
                value={form.code}
                onChange={(event) =>
                  setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))
                }
                className="field-input font-mono uppercase"
                maxLength={2}
                placeholder="FR"
                disabled={editor?.mode === 'edit'}
              />
            </label>
            <label className="block">
              <span className="field-label">Country name</span>
              <input
                type="text"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                className="field-input"
                maxLength={120}
                placeholder="France"
              />
            </label>
          </div>

          <label className="block">
            <span className="field-label">Region</span>
            <input
              type="text"
              value={form.region}
              onChange={(event) => setForm((current) => ({ ...current, region: event.target.value }))}
              className="field-input"
              maxLength={80}
              placeholder="Europe"
            />
            <span className="field-help">Optional grouping used by filters and reporting.</span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-100 p-3">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                setForm((current) => ({ ...current, isActive: event.target.checked }))
              }
              className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-500"
            />
            <span>
              <span className="block text-sm font-bold text-ink-900">Available to applicants</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-400">
                Inactive countries are hidden from the visa finder and cannot host new
                applications.
              </span>
            </span>
          </label>

          {formError && (
            <p className="field-error" role="alert">
              {formError}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
