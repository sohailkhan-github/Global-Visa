import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  FilePlus2,
  FileText,
  Globe2,
  Languages,
  PencilLine,
  RefreshCw,
  Search,
  Send,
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
import { flagEmoji, formatDateTime } from '../../lib/format.js';

const LOCALES = ['en', 'fr', 'es', 'ar', 'de', 'pt', 'it', 'nl', 'zh', 'ja'];
const TYPES = [
  { value: '', label: 'All types' },
  { value: 'page', label: 'Page' },
  { value: 'banner', label: 'Banner' },
  { value: 'faq', label: 'FAQ' },
  { value: 'notice', label: 'Notice' },
];
const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'in_review', label: 'In review' },
  { value: 'approved', label: 'Approved' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

const EMPTY_FORM = {
  slug: '',
  title: '',
  contentType: 'page',
  locale: 'en',
  countryCode: '',
  summary: '',
};

function Stat({ icon: Icon, label, value, hint, tone = 'text-ink-900' }) {
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">{label}</p>
        <Icon className="h-4 w-4 text-ink-300" aria-hidden="true" />
      </div>
      <p className={`mt-1 text-2xl font-extrabold tracking-tight ${tone}`}>{value}</p>
      <p className="text-[11px] text-ink-400">{hint}</p>
    </div>
  );
}

export default function AdminContent() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const canEdit = hasPermission('content.edit');

  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({ counts: {}, total: 0, locales: [] });
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    locale: '',
    country: '',
    contentType: '',
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const [listResult, statsResult] = await Promise.all([
        api.get(`/admin/content?${params.toString()}`),
        api.get('/admin/content/stats'),
      ]);
      setItems(listResult.items ?? []);
      setStats(statsResult.stats ?? { counts: {}, total: 0, locales: [] });
    } catch (err) {
      setError(err.message || 'Could not load content.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/countries')
      .then((data) => setCountries(data.countries ?? []))
      .catch(() => setCountries([]));
  }, []);

  const counts = stats.counts ?? {};
  const hasFilters = Object.values(filters).some(Boolean);

  const localeSummary = useMemo(
    () =>
      (stats.locales ?? [])
        .map((row) => `${row.locale} (${row.count})`)
        .join(' · '),
    [stats.locales],
  );

  async function handleCreate(event) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const result = await api.post('/admin/content', {
        ...form,
        countryCode: form.countryCode || null,
      });
      toast.success('Content draft created.');
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      navigate(`/admin/content/${result.content.id}`);
    } catch (err) {
      setFormError(err.message || 'Could not create the content entry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Content"
        title="Content management"
        description="Draft, review, approve and publish portal content with scheduling, translations and version history."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            {canEdit && (
              <Button onClick={() => setCreateOpen(true)}>
                <FilePlus2 className="h-4 w-4" aria-hidden="true" /> New content
              </Button>
            )}
          </>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={FileText} label="All content" value={stats.total ?? 0} hint="entries in every locale" />
        <Stat
          icon={Send}
          label="In review"
          value={counts.in_review ?? 0}
          hint="awaiting approval"
          tone="text-amber-700"
        />
        <Stat
          icon={CalendarClock}
          label="Scheduled"
          value={counts.scheduled ?? 0}
          hint="queued for publication"
          tone="text-violet-700"
        />
        <Stat
          icon={CheckCircle2}
          label="Published"
          value={counts.published ?? 0}
          hint={localeSummary || 'live on the portal'}
          tone="text-emerald-700"
        />
      </div>

      <Card className="mt-5">
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-5">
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
                  setFilters((current) => ({ ...current, search: event.target.value }))
                }
                placeholder="Title or slug"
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
                setFilters((current) => ({ ...current, status: event.target.value }))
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

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Type
            </span>
            <select
              value={filters.contentType}
              onChange={(event) =>
                setFilters((current) => ({ ...current, contentType: event.target.value }))
              }
              className="field-input"
            >
              {TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Locale
            </span>
            <select
              value={filters.locale}
              onChange={(event) =>
                setFilters((current) => ({ ...current, locale: event.target.value }))
              }
              className="field-input"
            >
              <option value="">All locales</option>
              {LOCALES.map((locale) => (
                <option key={locale} value={locale}>
                  {locale}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Country
            </span>
            <select
              value={filters.country}
              onChange={(event) =>
                setFilters((current) => ({ ...current, country: event.target.value }))
              }
              className="field-input"
            >
              <option value="">All scopes</option>
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading ? (
          <PageLoader label="Loading content…" />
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
            icon={FileText}
            title="No content found"
            description={
              hasFilters
                ? 'Try another status, locale or search term.'
                : 'Create your first page, banner or FAQ entry.'
            }
            action={
              hasFilters ? (
                <Button
                  variant="outline"
                  onClick={() =>
                    setFilters({ search: '', status: '', locale: '', country: '', contentType: '' })
                  }
                >
                  Clear filters
                </Button>
              ) : canEdit ? (
                <Button onClick={() => setCreateOpen(true)}>
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" /> New content
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Title</th>
                  <th className="px-3 py-2.5 font-semibold">Scope</th>
                  <th className="px-3 py-2.5 font-semibold">Type</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Version</th>
                  <th className="px-3 py-2.5 font-semibold">Updated</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-ink-50/70">
                    <td className="px-5 py-3 sm:px-6">
                      <p className="font-semibold text-ink-900">{item.title}</p>
                      <p className="font-mono text-[11px] text-ink-400">/{item.slug}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">
                      <span className="inline-flex items-center gap-1.5">
                        {item.countryCode ? (
                          <>
                            <span>{flagEmoji(item.countryCode)}</span>
                            <span>{item.countryCode}</span>
                          </>
                        ) : (
                          <>
                            <Globe2 className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                            Global
                          </>
                        )}
                      </span>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-400">
                        <Languages className="h-3 w-3" aria-hidden="true" /> {item.locale}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-xs capitalize text-ink-600">{item.contentType}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={item.status} />
                      {item.status === 'scheduled' && item.scheduledFor && (
                        <p className="mt-1 text-[11px] text-violet-600">
                          {formatDateTime(item.scheduledFor)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-500">v{item.version}</td>
                    <td className="px-3 py-3 text-xs text-ink-500">
                      {formatDateTime(item.updatedAt)}
                    </td>
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/admin/content/${item.id}`}
                          className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                        >
                          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                          {canEdit ? 'Edit' : 'View'}
                        </Link>
                        {item.status === 'archived' && (
                          <Archive className="h-3.5 w-3.5 text-ink-300" aria-hidden="true" />
                        )}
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
        open={createOpen}
        title="New content"
        description="Create a draft. You can add the body, SEO fields and translations in the editor."
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-content-form" loading={saving}>
              Create draft
            </Button>
          </>
        }
      >
        <form id="create-content-form" onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Title
            </span>
            <input
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              required
              className="field-input"
              placeholder="About VisaFlow"
            />
          </label>

          <label className="block">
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

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Type
            </span>
            <select
              value={form.contentType}
              onChange={(event) =>
                setForm((current) => ({ ...current, contentType: event.target.value }))
              }
              className="field-input"
            >
              {TYPES.filter((option) => option.value).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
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

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Summary
            </span>
            <textarea
              value={form.summary}
              onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))}
              rows={2}
              className="field-input resize-y"
              placeholder="Optional short summary shown under the title."
            />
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
