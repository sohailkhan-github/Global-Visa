import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ClipboardList,
  FileText,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { api } from '../../lib/api.js';
import { flagEmoji } from '../../lib/format.js';

export default function AdminRequirements() {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/admin/policies?limit=200');
      setPolicies(result.policies ?? []);
    } catch (err) {
      setError(err.message || 'Could not load requirements.');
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

  const totals = useMemo(() => {
    let sections = 0;
    let fields = 0;
    let documents = 0;
    for (const policy of policies) {
      sections += policy.requirements?.sections?.length ?? 0;
      fields +=
        policy.requirements?.sections?.reduce(
          (sum, section) => sum + (section.fields?.length ?? 0),
          0,
        ) ?? 0;
      documents += policy.requirements?.documents?.length ?? 0;
    }
    return { sections, fields, documents };
  }, [policies]);

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Requirements & documents"
        description="Review the application form sections, fields and document slots configured for each visa policy."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            <Link to="/admin/policies" className={buttonClasses({ variant: 'primary' })}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Manage policies
            </Link>
          </>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Policies</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{policies.length}</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Sections</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-700">{totals.sections}</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Form fields</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-700">{totals.fields}</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Document slots</p>
          <p className="mt-1 text-2xl font-extrabold text-violet-700">{totals.documents}</p>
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
          <PageLoader label="Loading requirements…" />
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
            icon={ClipboardList}
            title="No policies found"
            description="Create a visa policy to configure its requirements and documents."
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {filtered.map((policy) => {
              const isOpen = expanded === policy.id;
              const sections = policy.requirements?.sections ?? [];
              const documents = policy.requirements?.documents ?? [];
              return (
                <li key={policy.id}>
                  <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="flex items-start gap-2.5">
                      <span className="text-lg leading-none">{flagEmoji(policy.country.code)}</span>
                      <div>
                        <p className="font-semibold text-ink-900">{policy.name}</p>
                        <p className="text-[11px] text-ink-400">
                          {policy.country.name} ·{' '}
                          <span className="font-mono">{policy.visaType}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200">
                        {sections.length} section{sections.length === 1 ? '' : 's'}
                      </Badge>
                      <Badge tone="bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200">
                        {sections.reduce((sum, section) => sum + (section.fields?.length ?? 0), 0)}{' '}
                        fields
                      </Badge>
                      <Badge tone="bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200">
                        {documents.length} document{documents.length === 1 ? '' : 's'}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpanded(isOpen ? '' : policy.id)}
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition ${isOpen ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                        {isOpen ? 'Hide' : 'Inspect'}
                      </Button>
                      <Link
                        to={`/admin/policies/${policy.id}?tab=requirements`}
                        className={buttonClasses({ variant: 'outline', size: 'sm' })}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                      </Link>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="grid gap-4 border-t border-ink-100 bg-ink-50/50 px-5 py-4 sm:px-6 lg:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">
                          Application form
                        </p>
                        <div className="mt-2 space-y-3">
                          {sections.map((section) => (
                            <div key={section.key} className="rounded-xl border border-ink-100 bg-white p-3">
                              <p className="text-xs font-bold text-ink-800">
                                {section.title}{' '}
                                <span className="font-mono text-[10px] font-normal text-ink-400">
                                  {section.key}
                                </span>
                              </p>
                              {section.description && (
                                <p className="mt-0.5 text-[11px] text-ink-500">
                                  {section.description}
                                </p>
                              )}
                              <ul className="mt-2 space-y-1">
                                {(section.fields ?? []).map((field) => (
                                  <li
                                    key={field.key}
                                    className="flex items-center justify-between gap-2 text-[11px] text-ink-600"
                                  >
                                    <span>
                                      {field.label}{' '}
                                      <span className="font-mono text-[10px] text-ink-400">
                                        {field.key}
                                      </span>
                                    </span>
                                    <span className="shrink-0 rounded bg-ink-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-ink-500">
                                      {field.type}
                                      {field.required ? ' · required' : ''}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">
                          Documents
                        </p>
                        <div className="mt-2 space-y-2">
                          {documents.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-ink-200 p-3 text-xs text-ink-400">
                              No document slots configured.
                            </p>
                          ) : (
                            documents.map((document) => (
                              <div
                                key={document.key}
                                className="flex items-start justify-between gap-2 rounded-xl border border-ink-100 bg-white p-3"
                              >
                                <div>
                                  <p className="text-xs font-bold text-ink-800">
                                    {document.label}{' '}
                                    <span className="font-mono text-[10px] font-normal text-ink-400">
                                      {document.key}
                                    </span>
                                  </p>
                                  {document.description && (
                                    <p className="mt-0.5 text-[11px] text-ink-500">
                                      {document.description}
                                    </p>
                                  )}
                                  <p className="mt-1 flex items-center gap-1 text-[10px] text-ink-400">
                                    <FileText className="h-3 w-3" aria-hidden="true" />
                                    {document.accept?.join(', ')} · max {document.maxSizeMB} MB
                                  </p>
                                </div>
                                <Badge
                                  tone={
                                    document.required
                                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                                      : 'bg-ink-100 text-ink-500 ring-1 ring-inset ring-ink-200'
                                  }
                                >
                                  {document.required ? 'Required' : 'Optional'}
                                </Badge>
                              </div>
                            ))
                          )}
                        </div>

                        {(policy.requirements?.notes ?? []).length > 0 && (
                          <>
                            <p className="mt-4 text-[11px] font-bold uppercase tracking-wide text-ink-400">
                              Applicant notes
                            </p>
                            <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-ink-600">
                              {policy.requirements.notes.map((note) => (
                                <li key={note}>{note}</li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
