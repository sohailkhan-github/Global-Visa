import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Globe2,
  Languages,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji } from '../../lib/format.js';

const LOCALES = ['en', 'fr', 'es', 'ar', 'de', 'pt', 'it', 'nl', 'zh', 'ja'];

export default function AdminTranslations() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const canTranslate = hasPermission('content.translate') || hasPermission('content.edit');

  const [items, setItems] = useState([]);
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [localeFilter, setLocaleFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ slug: '', title: '', locale: 'fr', countryCode: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/admin/content?limit=200');
      setItems(result.items ?? []);
    } catch (err) {
      setError(err.message || 'Could not load translations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/countries')
      .then((data) => setCountries(data.countries ?? []))
      .catch(() => setCountries([]));
  }, []);

  const groups = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      if (search && !`${item.slug} ${item.title}`.toLowerCase().includes(search.toLowerCase())) {
        continue;
      }
      if (localeFilter && item.locale !== localeFilter) continue;
      const existing = map.get(item.slug) ?? { slug: item.slug, entries: [] };
      existing.entries.push(item);
      map.set(item.slug, existing);
    }
    return [...map.values()]
      .map((group) => ({
        ...group,
        entries: [...group.entries].sort((a, b) => a.locale.localeCompare(b.locale)),
        locales: new Set(group.entries.map((entry) => entry.locale)),
      }))
      .sort((a, b) => a.slug.localeCompare(b.slug));
  }, [items, search, localeFilter]);

  const localeCoverage = useMemo(() => {
    const counts = {};
    for (const item of items) counts[item.locale] = (counts[item.locale] ?? 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [items]);

  function openCreate(slug = '') {
    const existing = items.find((item) => item.slug === slug);
    setForm({
      slug,
      title: existing ? `${existing.title} (translation)` : '',
      locale: 'fr',
      countryCode: '',
    });
    setFormError('');
    setCreateOpen(true);
  }

  async function handleCreate(event) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const result = await api.post('/admin/content', {
        slug: form.slug,
        title: form.title,
        locale: form.locale,
        countryCode: form.countryCode || null,
        contentType: 'page',
        body: '',
      });
      toast.success('Translation draft created.');
      setCreateOpen(false);
      navigate(`/admin/content/${result.content.id}`);
    } catch (err) {
      setFormError(err.message || 'Could not create the translation.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Localization"
        title="Translations & localization"
        description="Track locale coverage, create translated versions and keep country-specific copy in sync."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            {canTranslate && (
              <Button onClick={() => openCreate()}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add translation
              </Button>
            )}
          </>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2">
        {localeCoverage.length === 0 ? (
          <span className="text-sm text-ink-500">No locales yet.</span>
        ) : (
          localeCoverage.map(([locale, count]) => (
            <button
              key={locale}
              type="button"
              onClick={() => setLocaleFilter((current) => (current === locale ? '' : locale))}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                localeFilter === locale
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300'
              }`}
            >
              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
              {locale} <span className="opacity-70">{count}</span>
            </button>
          ))
        )}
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
                placeholder="Slug or title"
                className="field-input pl-10"
              />
            </div>
          </label>
        </div>

        {loading ? (
          <PageLoader label="Loading translations…" />
        ) : error ? (
          <div className="p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : groups.length === 0 ? (
          <EmptyState
            icon={Languages}
            title="No translations found"
            description="Create a translation for an existing content slug to get started."
            action={
              canTranslate ? (
                <Button onClick={() => openCreate()}>
                  <Plus className="h-4 w-4" aria-hidden="true" /> Add translation
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="divide-y divide-ink-100">
            {groups.map((group) => (
              <div key={group.slug} className="px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-ink-900">/{group.slug}</p>
                    <p className="text-[11px] text-ink-400">
                      {group.entries.length} version{group.entries.length === 1 ? '' : 's'} ·{' '}
                      {group.locales.size} locale{group.locales.size === 1 ? '' : 's'}
                    </p>
                  </div>
                  {canTranslate && (
                    <Button variant="outline" size="sm" onClick={() => openCreate(group.slug)}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add locale
                    </Button>
                  )}
                </div>

                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {group.entries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-ink-100 bg-ink-50/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-ink-800">
                          <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] uppercase text-ink-600 ring-1 ring-inset ring-ink-200">
                            {entry.locale}
                          </span>
                          {entry.countryCode ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
                              {flagEmoji(entry.countryCode)} {entry.countryCode}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
                              <Globe2 className="h-3 w-3" aria-hidden="true" /> Global
                            </span>
                          )}
                          <StatusBadge status={entry.status} />
                        </p>
                        <p className="mt-1 truncate text-xs text-ink-600">{entry.title}</p>
                      </div>
                      <Link
                        to={`/admin/content/${entry.id}`}
                        className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                      >
                        <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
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

      <Modal
        open={createOpen}
        title="Add a translation"
        description="Create a new locale version of an existing slug. Country versions override the global copy."
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="translation-form" loading={saving}>
              Create translation
            </Button>
          </>
        }
      >
        <form id="translation-form" onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Slug
            </span>
            <input
              value={form.slug}
              onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))}
              required
              className="field-input font-mono text-xs"
              placeholder="about-us"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Title
            </span>
            <input
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              required
              className="field-input"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Locale
            </span>
            <select
              value={form.locale}
              onChange={(event) => setForm((current) => ({ ...current, locale: event.target.value }))}
              className="field-input"
            >
              {LOCALES.map((locale) => (
                <option key={locale} value={locale}>
                  {locale}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Country version
            </span>
            <select
              value={form.countryCode}
              onChange={(event) =>
                setForm((current) => ({ ...current, countryCode: event.target.value }))
              }
              className="field-input"
            >
              <option value="">Global</option>
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </label>
          {formError && (
            <p className="sm:col-span-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {formError}
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
}
