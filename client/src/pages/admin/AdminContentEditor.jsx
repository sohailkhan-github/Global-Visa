import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  History,
  Laptop,
  Monitor,
  Save,
  Send,
  Smartphone,
  Undo2,
  XCircle,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { cn } from '../../lib/cn.js';

const LOCALES = ['en', 'fr', 'es', 'ar', 'de', 'pt', 'it', 'nl', 'zh', 'ja'];
const TYPES = ['page', 'banner', 'faq', 'notice'];
const TABS = [
  { key: 'content', label: 'Content', icon: Monitor },
  { key: 'seo', label: 'SEO', icon: Eye },
  { key: 'preview', label: 'Preview', icon: Laptop },
  { key: 'versions', label: 'Version history', icon: History },
];

function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function AdminContentEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { hasPermission } = useAuth();

  const canEdit = hasPermission('content.edit');
  const canApprove = hasPermission('content.approve');
  const canPublish = hasPermission('content.publish');

  const [content, setContent] = useState(null);
  const [countries, setCountries] = useState([]);
  const [form, setForm] = useState({
    slug: '',
    title: '',
    contentType: 'page',
    locale: 'en',
    countryCode: '',
    summary: '',
    body: '',
    seoTitle: '',
    seoDescription: '',
  });
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('content');
  const [saving, setSaving] = useState(false);
  const [acting, setActing] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleFor, setScheduleFor] = useState('');
  const [previewMode, setPreviewMode] = useState('desktop');

  const load = useCallback(async () => {
    if (isNew) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.get(`/admin/content/${id}`);
      const entry = result.content;
      setContent(entry);
      setForm({
        slug: entry.slug ?? '',
        title: entry.title ?? '',
        contentType: entry.contentType ?? 'page',
        locale: entry.locale ?? 'en',
        countryCode: entry.countryCode ?? '',
        summary: entry.summary ?? '',
        body: entry.body ?? '',
        seoTitle: entry.seoTitle ?? '',
        seoDescription: entry.seoDescription ?? '',
      });
    } catch (err) {
      setError(err.message || 'Could not load this content entry.');
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/countries')
      .then((data) => setCountries(data.countries ?? []))
      .catch(() => setCountries([]));
  }, []);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSave(event) {
    event?.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        countryCode: form.countryCode || null,
        summary: form.summary || null,
        seoTitle: form.seoTitle || null,
        seoDescription: form.seoDescription || null,
      };
      if (isNew) {
        const result = await api.post('/admin/content', payload);
        toast.success('Content draft created.');
        navigate(`/admin/content/${result.content.id}`, { replace: true });
      } else {
        const result = await api.patch(`/admin/content/${id}`, payload);
        setContent(result.content);
        toast.success(
          ['published', 'scheduled', 'approved'].includes(content.status)
            ? 'Saved. The entry is back in draft for re-approval.'
            : 'Content saved.',
        );
      }
    } catch (err) {
      setError(err.message || 'Could not save the content.');
    } finally {
      setSaving(false);
    }
  }

  async function runAction(action, extra = {}) {
    setActing(action);
    setError('');
    try {
      const result = await api.post(`/admin/content/${id}/actions`, { action, ...extra });
      setContent(result.content);
      toast.success(`Content ${action.replace('_', ' ')} completed.`);
      setScheduleOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not update the content status.');
    } finally {
      setActing('');
    }
  }

  async function handleSchedule(event) {
    event.preventDefault();
    if (!scheduleFor) return;
    await runAction('schedule', { scheduledFor: new Date(scheduleFor).toISOString() });
  }

  async function handleRollback(version) {
    setActing(`rollback-${version.id}`);
    try {
      const result = await api.post(`/admin/content/${id}/rollback`, {
        versionId: version.id,
        note: `Rolled back to v${version.version}`,
      });
      setContent(result.content);
      setForm({
        slug: result.content.slug ?? '',
        title: result.content.title ?? '',
        contentType: result.content.contentType ?? 'page',
        locale: result.content.locale ?? 'en',
        countryCode: result.content.countryCode ?? '',
        summary: result.content.summary ?? '',
        body: result.content.body ?? '',
        seoTitle: result.content.seoTitle ?? '',
        seoDescription: result.content.seoDescription ?? '',
      });
      toast.success(`Restored version ${version.version} as a draft.`);
      setTab('content');
    } catch (err) {
      toast.error(err.message || 'Could not restore that version.');
    } finally {
      setActing('');
    }
  }

  const actions = useMemo(() => {
    if (!content) return [];
    const list = [];
    const status = content.status;
    if (status === 'draft' && canEdit) {
      list.push({ action: 'submit', label: 'Submit for review', icon: Send, variant: 'primary' });
    }
    if (status === 'in_review' && canApprove) {
      list.push({ action: 'approve', label: 'Approve', icon: CheckCircle2, variant: 'primary' });
      list.push({ action: 'request_changes', label: 'Request changes', icon: XCircle, variant: 'outline' });
    }
    if (['approved', 'scheduled'].includes(status) && canPublish) {
      list.push({ action: 'publish', label: 'Publish now', icon: Send, variant: 'primary' });
      if (status === 'approved') {
        list.push({
          action: 'schedule',
          label: 'Schedule',
          icon: CalendarClock,
          variant: 'outline',
          opensSchedule: true,
        });
      } else {
        list.push({ action: 'unschedule', label: 'Cancel schedule', icon: Clock, variant: 'outline' });
      }
    }
    if (status === 'published' && canPublish) {
      list.push({ action: 'unpublish', label: 'Unpublish', icon: Undo2, variant: 'outline' });
    }
    if (status !== 'archived' && canEdit) {
      list.push({ action: 'archive', label: 'Archive', icon: Archive, variant: 'ghost' });
    }
    if (status === 'archived' && canEdit) {
      list.push({ action: 'restore', label: 'Restore to draft', icon: Undo2, variant: 'primary' });
    }
    return list;
  }, [content, canEdit, canApprove, canPublish]);

  if (loading) return <PageLoader label="Loading content…" />;

  if (error && !content && !isNew) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        <p>{error}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Link
        to="/admin/content"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to content
      </Link>

      <PageHeader
        eyebrow="Content editor"
        title={isNew ? 'New content' : form.title || 'Untitled content'}
        description={
          isNew
            ? 'Create a draft page, banner, FAQ or notice.'
            : `Slug /${form.slug} · ${form.locale}${form.countryCode ? ` · ${form.countryCode}` : ' · Global'}`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isNew && (
              <Link
                to={`/pages/${form.slug}${form.locale !== 'en' ? `?locale=${form.locale}` : ''}`}
                target="_blank"
                rel="noreferrer"
                className={buttonClasses({ variant: 'ghost', size: 'sm' })}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> View portal
              </Link>
            )}
            {canEdit && (
              <Button type="submit" form="content-form" loading={saving}>
                {!saving && <Save className="h-4 w-4" aria-hidden="true" />} Save changes
              </Button>
            )}
          </div>
        }
      />

      {!isNew && content && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-ink-100 bg-white p-3 shadow-card">
          <StatusBadge status={content.status} />
          <span className="text-xs text-ink-500">Version {content.version}</span>
          {content.scheduledFor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-700">
              <CalendarClock className="h-3 w-3" aria-hidden="true" />
              {formatDateTime(content.scheduledFor)}
            </span>
          )}
          {content.publishedAt && (
            <span className="text-[11px] text-ink-400">
              Published {formatDateTime(content.publishedAt)}
            </span>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {actions.map((item) => {
              const Icon = item.icon;
              return (
                <Button
                  key={item.action}
                  variant={item.variant}
                  size="sm"
                  loading={acting === item.action}
                  onClick={() =>
                    item.opensSchedule ? setScheduleOpen(true) : runAction(item.action)
                  }
                >
                  {acting !== item.action && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                  {item.label}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-ink-100 bg-white p-1 shadow-card">
        {TABS.filter((item) => !isNew || item.key === 'content').map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition',
                active
                  ? 'bg-ink-900 text-white shadow-sm'
                  : 'text-ink-500 hover:bg-ink-50 hover:text-ink-800',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {(tab === 'content' || tab === 'seo') && (
        <form id="content-form" onSubmit={handleSave}>
          <Card className="mt-5">
            <CardHeader
              title={tab === 'content' ? 'Content' : 'Search engine metadata'}
              description={
                tab === 'content'
                  ? 'Publishing this entry updates the public portal immediately.'
                  : 'Titles and descriptions used by search engines and social previews.'
              }
            />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              {tab === 'content' ? (
                <>
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                      Title
                    </span>
                    <input
                      value={form.title}
                      onChange={(event) => update('title', event.target.value)}
                      required
                      className="field-input"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                      Slug
                    </span>
                    <input
                      value={form.slug}
                      onChange={(event) => update('slug', event.target.value)}
                      required
                      className="field-input font-mono text-xs"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                      Type
                    </span>
                    <select
                      value={form.contentType}
                      onChange={(event) => update('contentType', event.target.value)}
                      className="field-input"
                    >
                      {TYPES.map((type) => (
                        <option key={type} value={type} className="capitalize">
                          {type}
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
                      onChange={(event) => update('locale', event.target.value)}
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
                      onChange={(event) => update('countryCode', event.target.value)}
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
                      onChange={(event) => update('summary', event.target.value)}
                      rows={2}
                      className="field-input resize-y"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                      Body
                    </span>
                    <textarea
                      value={form.body}
                      onChange={(event) => update('body', event.target.value)}
                      rows={16}
                      className="field-input resize-y font-mono text-xs leading-relaxed"
                    />
                    <span className="mt-1.5 block text-[11px] text-ink-400">
                      Plain text with line breaks. Each paragraph is preserved on the portal.
                    </span>
                  </label>
                </>
              ) : (
                <>
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                      SEO title
                    </span>
                    <input
                      value={form.seoTitle}
                      onChange={(event) => update('seoTitle', event.target.value)}
                      className="field-input"
                      maxLength={200}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                      SEO description
                    </span>
                    <textarea
                      value={form.seoDescription}
                      onChange={(event) => update('seoDescription', event.target.value)}
                      rows={4}
                      className="field-input resize-y"
                      maxLength={400}
                    />
                  </label>
                </>
              )}
            </CardBody>
          </Card>
        </form>
      )}

      {tab === 'preview' && (
        <Card className="mt-5">
          <CardHeader
            title="Preview"
            description="Preview the published layout on desktop and mobile before you publish."
            action={
              <div className="flex items-center gap-1 rounded-lg border border-ink-200 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className={cn(
                    'rounded-md p-1.5 transition',
                    previewMode === 'desktop'
                      ? 'bg-ink-900 text-white'
                      : 'text-ink-500 hover:bg-ink-50',
                  )}
                  aria-label="Desktop preview"
                >
                  <Monitor className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={cn(
                    'rounded-md p-1.5 transition',
                    previewMode === 'mobile'
                      ? 'bg-ink-900 text-white'
                      : 'text-ink-500 hover:bg-ink-50',
                  )}
                  aria-label="Mobile preview"
                >
                  <Smartphone className="h-4 w-4" />
                </button>
              </div>
            }
          />
          <CardBody className="bg-ink-50/60">
            <div
              className={cn(
                'mx-auto overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-card transition-all',
                previewMode === 'desktop' ? 'w-full max-w-3xl' : 'w-full max-w-[390px]',
              )}
            >
              <div className="flex items-center gap-1.5 border-b border-ink-100 bg-ink-50 px-3 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
                <span className="ml-2 truncate font-mono text-[10px] text-ink-400">
                  visaflow.app/pages/{form.slug || 'your-page'}
                </span>
              </div>
              <div className="px-5 py-6 sm:px-8 sm:py-8">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700">
                  {form.contentType}
                  {form.countryCode ? ` · ${form.countryCode}` : ''}
                  {form.locale !== 'en' ? ` · ${form.locale}` : ''}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-900">
                  {form.title || 'Untitled content'}
                </h2>
                {form.summary && (
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">{form.summary}</p>
                )}
                <div className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink-700">
                  {form.body || 'The body will appear here.'}
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {tab === 'versions' && (
        <Card className="mt-5">
          <CardHeader
            title="Version history"
            description="Every save, status change and rollback is recorded. Restoring creates a new draft."
          />
          <CardBody className="p-0">
            {!content?.versions?.length ? (
              <p className="px-5 py-8 text-center text-sm text-ink-500">
                Save the draft to create the first version.
              </p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {content.versions.map((version) => (
                  <li
                    key={version.id}
                    className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-ink-900">v{version.version}</span>
                        <StatusBadge status={version.status} />
                        <span className="text-[11px] text-ink-400">
                          {formatDateTime(version.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {version.note || 'No note'}
                        {version.createdByName ? ` · ${version.createdByName}` : ''}
                      </p>
                    </div>
                    {canEdit && (
                      <Button
                        variant="outline"
                        size="sm"
                        loading={acting === `rollback-${version.id}`}
                        onClick={() => handleRollback(version)}
                      >
                        {acting !== `rollback-${version.id}` && (
                          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Restore
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}

      <Modal
        open={scheduleOpen}
        title="Schedule publication"
        description="The entry will publish automatically at the selected time and the portal will pick it up immediately."
        onClose={() => setScheduleOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setScheduleOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="schedule-form"
              loading={acting === 'schedule'}
              disabled={!scheduleFor}
            >
              Schedule
            </Button>
          </>
        }
      >
        <form id="schedule-form" onSubmit={handleSchedule}>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Publication date & time
            </span>
            <input
              type="datetime-local"
              value={scheduleFor || toLocalInput(content?.scheduledFor)}
              min={toLocalInput(new Date(Date.now() + 5 * 60_000).toISOString())}
              onChange={(event) => setScheduleFor(event.target.value)}
              className="field-input"
              required
            />
          </label>
          <p className="mt-2 text-xs text-ink-500">
            Times are shown in your local timezone. Scheduled entries can be published early or
            cancelled from the status bar.
          </p>
        </form>
      </Modal>
    </div>
  );
}
