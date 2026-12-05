import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import DynamicFormRenderer from '../../components/DynamicFormRenderer.jsx';
import RequirementsSummary from '../../components/RequirementsSummary.jsx';
import CountrySelect from '../../components/CountrySelect.jsx';
import FlyerUploader from '../../components/FlyerUploader.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { buttonClasses } from '../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api, uploadFile } from '../../lib/api.js';
import { errorsFromApi } from '../../lib/validation.js';
import { formatMoney } from '../../lib/format.js';
import { cn } from '../../lib/cn.js';

const TABS = [
  { key: 'basics', label: 'Basics', icon: FileText },
  { key: 'requirements', label: 'Requirements', icon: ClipboardList },
  { key: 'eligibility', label: 'Eligibility', icon: ShieldCheck },
  { key: 'flyer', label: 'Flyer', icon: ImageIcon },
  { key: 'preview', label: 'Preview', icon: Eye },
];

const FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'tel',
  'number',
  'date',
  'select',
  'radio',
  'checkbox',
  'country',
];

const DOCUMENT_TYPES = [
  { value: 'application/pdf', label: 'PDF' },
  { value: 'image/jpeg', label: 'JPEG' },
  { value: 'image/png', label: 'PNG' },
  { value: 'image/webp', label: 'WebP' },
];

/** Starter form that satisfies the policy JSON contract. */
const DEFAULT_REQUIREMENTS = {
  schemaVersion: 1,
  sections: [
    {
      key: 'personal',
      title: 'Personal details',
      description: 'Tell us about the traveller.',
      fields: [
        {
          key: 'fullName',
          label: 'Full name (as on passport)',
          type: 'text',
          required: true,
          prefill: 'fullName',
          maxLength: 120,
        },
        {
          key: 'dateOfBirth',
          label: 'Date of birth',
          type: 'date',
          required: true,
          maxDate: 'today',
        },
        {
          key: 'nationality',
          label: 'Citizenship',
          type: 'country',
          required: true,
          prefill: 'nationality',
        },
        {
          key: 'passportNumber',
          label: 'Passport number',
          type: 'text',
          required: true,
          pattern: '^[A-Z0-9]{6,12}$',
          patternMessage: 'Use 6–12 letters or numbers, without spaces.',
          maxLength: 12,
        },
        {
          key: 'passportExpiry',
          label: 'Passport expiry date',
          type: 'date',
          required: true,
          minDate: 'today',
        },
      ],
    },
    {
      key: 'contact',
      title: 'Contact details',
      fields: [
        { key: 'email', label: 'Email address', type: 'email', required: true, prefill: 'email' },
        { key: 'phone', label: 'Mobile number', type: 'tel', required: true, prefill: 'phone' },
      ],
    },
    {
      key: 'travel',
      title: 'Trip details',
      fields: [
        {
          key: 'intendedArrivalDate',
          label: 'Intended arrival date',
          type: 'date',
          required: true,
          minDate: 'today',
        },
        {
          key: 'purpose',
          label: 'Purpose of visit',
          type: 'select',
          required: true,
          options: [
            { value: 'tourism', label: 'Tourism / holiday' },
            { value: 'business', label: 'Business' },
            { value: 'family', label: 'Visiting family or friends' },
          ],
        },
        {
          key: 'companyName',
          label: 'Company hosting your visit',
          type: 'text',
          required: true,
          showIf: { field: 'purpose', equals: 'business' },
        },
      ],
    },
  ],
  documents: [
    {
      key: 'passport_scan',
      label: 'Passport bio page',
      description: 'A clear colour scan of the photo page of your passport.',
      required: true,
      accept: ['application/pdf', 'image/jpeg', 'image/png'],
      maxSizeMB: 5,
    },
    {
      key: 'photo',
      label: 'Passport-style photograph',
      required: false,
      accept: ['image/jpeg', 'image/png'],
      maxSizeMB: 2,
    },
  ],
  notes: [],
};

const EMPTY_FORM = {
  countryCode: '',
  visaType: '',
  name: '',
  summary: '',
  description: '',
  processingTimeMinDays: '5',
  processingTimeMaxDays: '15',
  baseFee: '0.00',
  serviceFee: '0.00',
  currency: 'USD',
  validityDays: '',
  maxStayDays: '',
  entryType: 'single',
  isActive: true,
};

function policyToForm(policy) {
  return {
    countryCode: policy.country?.code ?? '',
    visaType: policy.visaType ?? '',
    name: policy.name ?? '',
    summary: policy.summary ?? '',
    description: policy.description ?? '',
    processingTimeMinDays: String(policy.processingTimeDays?.min ?? ''),
    processingTimeMaxDays: String(policy.processingTimeDays?.max ?? ''),
    baseFee: ((policy.fees?.baseCents ?? 0) / 100).toFixed(2),
    serviceFee: ((policy.fees?.serviceCents ?? 0) / 100).toFixed(2),
    currency: policy.fees?.currency ?? 'USD',
    validityDays: policy.validityDays == null ? '' : String(policy.validityDays),
    maxStayDays: policy.maxStayDays == null ? '' : String(policy.maxStayDays),
    entryType: policy.entryType ?? 'single',
    isActive: policy.isActive ?? true,
  };
}

function parseCodes(value) {
  return value
    .split(/[\s,]+/)
    .map((code) => code.trim().toUpperCase())
    .filter((code) => /^[A-Z]{2}$/.test(code));
}

function codesToText(codes) {
  return (codes ?? []).join(', ');
}

function normaliseRequirements(value) {
  const requirements = value && typeof value === 'object' ? value : DEFAULT_REQUIREMENTS;
  return {
    schemaVersion: 1,
    sections: Array.isArray(requirements.sections) ? requirements.sections : [],
    documents: Array.isArray(requirements.documents) ? requirements.documents : [],
    notes: Array.isArray(requirements.notes) ? requirements.notes : [],
  };
}

function uniqueKey(prefix, existing) {
  const taken = new Set(existing);
  let index = existing.length + 1;
  let key = `${prefix}${index}`;
  while (taken.has(key)) {
    index += 1;
    key = `${prefix}${index}`;
  }
  return key;
}

function allFieldKeys(requirements) {
  return (requirements.sections ?? []).flatMap((section) =>
    (section.fields ?? []).map((field) => field.key),
  );
}

function optionsToText(options) {
  return (options ?? [])
    .map((option) =>
      option.label && option.label !== option.value
        ? `${option.value}: ${option.label}`
        : option.value,
    )
    .join('\n');
}

function textToOptions(text) {
  return String(text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf(':');
      if (separator === -1) return { value: line, label: line };
      const value = line.slice(0, separator).trim();
      const label = line.slice(separator + 1).trim() || value;
      return { value, label };
    })
    .filter((option) => option.value);
}

function Field({ label, hint, error, children, className }) {
  return (
    <label className={cn('block', className)}>
      <span className="field-label">{label}</span>
      {children}
      {error ? (
        <p className="field-error" role="alert">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && <p className="field-help">{hint}</p>
      )}
    </label>
  );
}

export default function AdminPolicyEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(EMPTY_FORM);
  const [requirements, setRequirements] = useState(DEFAULT_REQUIREMENTS);
  const [eligibility, setEligibility] = useState({
    default: 'eligible',
    excludedText: '',
    etaText: '',
    notes: '',
  });
  const [tab, setTab] = useState(() => {
    const requested = searchParams.get('tab');
    return TABS.some((item) => item.key === requested) ? requested : 'basics';
  });
  const [countries, setCountries] = useState([]);
  const [flyer, setFlyer] = useState(null);
  const [previewValues, setPreviewValues] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    api
      .get('/admin/countries')
      .then((data) => setCountries(data.countries ?? []))
      .catch(() => setCountries([]));
  }, []);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setFlyer(null);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    api
      .get(`/admin/policies/${id}`)
      .then(({ policy }) => {
        if (cancelled) return;
        setForm(policyToForm(policy));
        setFlyer(policy.flyer ?? null);
        setRequirements(normaliseRequirements(policy.requirements));
        const rules = policy.eligibilityRules ?? {};
        setEligibility({
          default: rules.default ?? 'eligible',
          excludedText: codesToText(rules.excluded),
          etaText: codesToText(rules.eta),
          notes: rules.notes ?? '',
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load this policy.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const requirementsFieldCount = useMemo(
    () =>
      requirements.sections.reduce(
        (sum, section) => sum + (section.fields?.length ?? 0),
        0,
      ),
    [requirements],
  );

  function updateForm(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function updateSection(index, patch) {
    setRequirements((current) => ({
      ...current,
      sections: current.sections.map((section, sectionIndex) =>
        sectionIndex === index ? { ...section, ...patch } : section,
      ),
    }));
  }

  function addSection() {
    setRequirements((current) => ({
      ...current,
      sections: [
        ...current.sections,
        {
          key: uniqueKey('section', current.sections.map((section) => section.key)),
          title: 'New section',
          description: '',
          fields: [
            {
              key: uniqueKey('field', allFieldKeys(current)),
              label: 'New field',
              type: 'text',
              required: false,
            },
          ],
        },
      ],
    }));
  }

  function removeSection(index) {
    setRequirements((current) => ({
      ...current,
      sections: current.sections.filter((_, sectionIndex) => sectionIndex !== index),
    }));
  }

  function updateField(sectionIndex, fieldIndex, patch) {
    setRequirements((current) => ({
      ...current,
      sections: current.sections.map((section, currentSectionIndex) =>
        currentSectionIndex === sectionIndex
          ? {
              ...section,
              fields: section.fields.map((field, currentFieldIndex) =>
                currentFieldIndex === fieldIndex ? { ...field, ...patch } : field,
              ),
            }
          : section,
      ),
    }));
  }

  function addField(sectionIndex) {
    setRequirements((current) => {
      const existing = allFieldKeys(current);
      return {
        ...current,
        sections: current.sections.map((section, currentSectionIndex) =>
          currentSectionIndex === sectionIndex
            ? {
                ...section,
                fields: [
                  ...section.fields,
                  {
                    key: uniqueKey('field', existing),
                    label: 'New field',
                    type: 'text',
                    required: false,
                  },
                ],
              }
            : section,
        ),
      };
    });
  }

  function removeField(sectionIndex, fieldIndex) {
    setRequirements((current) => ({
      ...current,
      sections: current.sections.map((section, currentSectionIndex) =>
        currentSectionIndex === sectionIndex
          ? {
              ...section,
              fields: section.fields.filter(
                (_, currentFieldIndex) => currentFieldIndex !== fieldIndex,
              ),
            }
          : section,
      ),
    }));
  }

  function updateDocument(index, patch) {
    setRequirements((current) => ({
      ...current,
      documents: current.documents.map((document, documentIndex) =>
        documentIndex === index ? { ...document, ...patch } : document,
      ),
    }));
  }

  function addDocument() {
    setRequirements((current) => ({
      ...current,
      documents: [
        ...current.documents,
        {
          key: uniqueKey('document', current.documents.map((document) => document.key)),
          label: 'New document',
          description: '',
          required: true,
          accept: ['application/pdf', 'image/jpeg', 'image/png'],
          maxSizeMB: 5,
        },
      ],
    }));
  }

  function removeDocument(index) {
    setRequirements((current) => ({
      ...current,
      documents: current.documents.filter((_, documentIndex) => documentIndex !== index),
    }));
  }

  function updateNote(index, value) {
    setRequirements((current) => ({
      ...current,
      notes: current.notes.map((note, noteIndex) => (noteIndex === index ? value : note)),
    }));
  }

  function addNote() {
    setRequirements((current) => ({ ...current, notes: [...current.notes, ''] }));
  }

  function removeNote(index) {
    setRequirements((current) => ({
      ...current,
      notes: current.notes.filter((_, noteIndex) => noteIndex !== index),
    }));
  }

  function toggleDocumentType(index, type, checked) {
    setRequirements((current) => ({
      ...current,
      documents: current.documents.map((document, documentIndex) => {
        if (documentIndex !== index) return document;
        const accept = new Set(document.accept ?? []);
        if (checked) accept.add(type);
        else accept.delete(type);
        if (accept.size === 0) return document;
        return { ...document, accept: [...accept] };
      }),
    }));
  }

  async function handleFlyerUpload(file, onProgress) {
    const formData = new FormData();
    formData.append('file', file);
    const result = await uploadFile(`/admin/policies/${id}/flyer`, formData, onProgress);
    setFlyer(result.policy.flyer ?? null);
    toast.success(flyer ? 'Flyer replaced.' : 'Flyer uploaded.');
  }

  async function handleFlyerRemove() {
    const result = await api.delete(`/admin/policies/${id}/flyer`);
    setFlyer(result.policy.flyer ?? null);
    toast.success('Flyer removed.');
  }

  async function handleSave() {
    setError('');
    setFieldErrors({});

    if (!requirements.sections?.length) {
      setError('Add at least one application form section before saving.');
      return;
    }

    const baseFee = Number(form.baseFee);
    const serviceFee = Number(form.serviceFee);

    const payload = {
      countryCode: form.countryCode,
      visaType: form.visaType.trim().toLowerCase(),
      name: form.name.trim(),
      summary: form.summary.trim() || null,
      description: form.description.trim() || null,
      processingTimeMinDays: Number(form.processingTimeMinDays),
      processingTimeMaxDays: Number(form.processingTimeMaxDays),
      baseFeeCents: Math.round((Number.isFinite(baseFee) ? baseFee : 0) * 100),
      serviceFeeCents: Math.round((Number.isFinite(serviceFee) ? serviceFee : 0) * 100),
      currency: form.currency.trim().toUpperCase(),
      validityDays: form.validityDays === '' ? null : Number(form.validityDays),
      maxStayDays: form.maxStayDays === '' ? null : Number(form.maxStayDays),
      entryType: form.entryType,
      requirements,
      eligibility: {
        default: eligibility.default,
        excluded: parseCodes(eligibility.excludedText),
        eta: parseCodes(eligibility.etaText),
        ...(eligibility.notes.trim() ? { notes: eligibility.notes.trim() } : {}),
      },
      isActive: form.isActive,
    };

    setSaving(true);
    try {
      const result = isEdit
        ? await api.patch(`/admin/policies/${id}`, payload)
        : await api.post('/admin/policies', payload);
      toast.success(isEdit ? 'Policy updated.' : 'Policy created.');
      navigate('/admin/policies', { state: { highlightId: result.policy.id } });
    } catch (err) {
      setFieldErrors(errorsFromApi(err));
      const details = err.details ?? [];
      setError(
        details.length
          ? details.map((detail) => `${detail.path}: ${detail.message}`).join(' · ')
          : err.message || 'The policy could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader label="Loading policy…" />;

  const totalCents =
    Math.round((Number(form.baseFee) || 0) * 100) +
    Math.round((Number(form.serviceFee) || 0) * 100);

  return (
    <div>
      <Link
        to="/admin/policies"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to policies
      </Link>

      <PageHeader
        className="mt-3"
        eyebrow={isEdit ? 'Edit policy' : 'New policy'}
        title={isEdit ? form.name || 'Untitled policy' : 'Create a visa policy'}
        description="Policy JSON drives the applicant form, document slots and validation. Changes go live immediately after saving."
        actions={
          <>
            <Link
              to="/admin/policies"
              className={buttonClasses({ variant: 'outline', size: 'md' })}
            >
              Cancel
            </Link>
            <Button onClick={handleSave} loading={saving}>
              {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
              {isEdit ? 'Save changes' : 'Create policy'}
            </Button>
          </>
        }
      />

      {error && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">{error}</p>
        </div>
      )}

      <div className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-ink-100 bg-white p-1.5 shadow-card scrollbar-thin">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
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

      {tab === 'basics' && (
        <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader
              title="Policy basics"
              description="Identity, destination and published copy for this visa route."
            />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Destination country"
                error={fieldErrors.countryCode}
                hint="Only active countries can accept applications."
              >
                <CountrySelect
                  countries={countries}
                  value={form.countryCode}
                  onChange={(value) => updateForm('countryCode', value)}
                />
              </Field>

              <Field
                label="Visa type slug"
                error={fieldErrors.visaType}
                hint="Lowercase, e.g. tourist, business, digital-nomad."
              >
                <input
                  type="text"
                  value={form.visaType}
                  onChange={(event) => updateForm('visaType', event.target.value)}
                  className={cn('field-input font-mono', fieldErrors.visaType && 'field-input-error')}
                  placeholder="tourist"
                  maxLength={60}
                />
              </Field>

              <Field
                label="Policy name"
                error={fieldErrors.name}
                className="sm:col-span-2"
                hint="Shown on visa cards and the application page."
              >
                <input
                  type="text"
                  value={form.name}
                  onChange={(event) => updateForm('name', event.target.value)}
                  className={cn('field-input', fieldErrors.name && 'field-input-error')}
                  placeholder="Tourist visa"
                  maxLength={160}
                />
              </Field>

              <Field
                label="Summary"
                error={fieldErrors.summary}
                className="sm:col-span-2"
                hint="One or two sentences for search results (max 600 characters)."
              >
                <textarea
                  rows={2}
                  value={form.summary}
                  onChange={(event) => updateForm('summary', event.target.value)}
                  className="field-input"
                  maxLength={600}
                  placeholder="For tourism, family visits and short business trips."
                />
              </Field>

              <Field
                label="Full description"
                error={fieldErrors.description}
                className="sm:col-span-2"
                hint="Markdown is not rendered — plain text only."
              >
                <textarea
                  rows={5}
                  value={form.description}
                  onChange={(event) => updateForm('description', event.target.value)}
                  className="field-input"
                  maxLength={5000}
                  placeholder="Explain who the visa is for, how it is processed and what applicants should expect."
                />
              </Field>
            </CardBody>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader title="Fees & processing" />
              <CardBody className="grid gap-4 sm:grid-cols-2">
                <Field label="Processing min (days)" error={fieldErrors.processingTimeMinDays}>
                  <input
                    type="number"
                    min="0"
                    max="730"
                    value={form.processingTimeMinDays}
                    onChange={(event) => updateForm('processingTimeMinDays', event.target.value)}
                    className={cn(
                      'field-input',
                      fieldErrors.processingTimeMinDays && 'field-input-error',
                    )}
                  />
                </Field>
                <Field label="Processing max (days)" error={fieldErrors.processingTimeMaxDays}>
                  <input
                    type="number"
                    min="0"
                    max="730"
                    value={form.processingTimeMaxDays}
                    onChange={(event) => updateForm('processingTimeMaxDays', event.target.value)}
                    className={cn(
                      'field-input',
                      fieldErrors.processingTimeMaxDays && 'field-input-error',
                    )}
                  />
                </Field>
                <Field label="Base fee" error={fieldErrors.baseFeeCents} hint="Government fee.">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.baseFee}
                    onChange={(event) => updateForm('baseFee', event.target.value)}
                    className={cn('field-input', fieldErrors.baseFeeCents && 'field-input-error')}
                  />
                </Field>
                <Field label="Service fee" error={fieldErrors.serviceFeeCents} hint="Platform fee.">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.serviceFee}
                    onChange={(event) => updateForm('serviceFee', event.target.value)}
                    className={cn('field-input', fieldErrors.serviceFeeCents && 'field-input-error')}
                  />
                </Field>
                <Field label="Currency" error={fieldErrors.currency}>
                  <input
                    type="text"
                    value={form.currency}
                    onChange={(event) => updateForm('currency', event.target.value.toUpperCase())}
                    className={cn('field-input font-mono uppercase', fieldErrors.currency && 'field-input-error')}
                    maxLength={3}
                    placeholder="USD"
                  />
                </Field>
                <Field label="Entry type" error={fieldErrors.entryType}>
                  <select
                    value={form.entryType}
                    onChange={(event) => updateForm('entryType', event.target.value)}
                    className="field-input"
                  >
                    <option value="single">Single entry</option>
                    <option value="multiple">Multiple entry</option>
                  </select>
                </Field>
                <Field label="Validity (days)" error={fieldErrors.validityDays} hint="Leave blank if not set.">
                  <input
                    type="number"
                    min="1"
                    max="3650"
                    value={form.validityDays}
                    onChange={(event) => updateForm('validityDays', event.target.value)}
                    className="field-input"
                    placeholder="e.g. 180"
                  />
                </Field>
                <Field label="Max stay (days)" error={fieldErrors.maxStayDays} hint="Per entry.">
                  <input
                    type="number"
                    min="1"
                    max="3650"
                    value={form.maxStayDays}
                    onChange={(event) => updateForm('maxStayDays', event.target.value)}
                    className="field-input"
                    placeholder="e.g. 90"
                  />
                </Field>

                <div className="sm:col-span-2 rounded-xl bg-ink-50 p-3 text-xs text-ink-600">
                  <div className="flex items-center justify-between">
                    <span>Total charged to applicant</span>
                    <span className="font-extrabold text-ink-900">
                      {formatMoney(totalCents, form.currency || 'USD')}
                    </span>
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Availability" />
              <CardBody>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-100 p-3">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(event) => updateForm('isActive', event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-500"
                  />
                  <span>
                    <span className="block text-sm font-bold text-ink-900">
                      Accept new applications
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-400">
                      Inactive policies stay visible in the admin catalogue but are hidden from
                      applicants.
                    </span>
                  </span>
                </label>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {tab === 'requirements' && (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
            <div>
              <p className="text-sm font-bold text-ink-900">Application form & documents</p>
              <p className="text-xs text-ink-500">
                {requirements.sections.length} section
                {requirements.sections.length === 1 ? '' : 's'} · {requirementsFieldCount} field
                {requirementsFieldCount === 1 ? '' : 's'} · {requirements.documents.length}{' '}
                document slot{requirements.documents.length === 1 ? '' : 's'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setTab('preview')}>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview applicant form
            </Button>
          </div>

          <Card>
            <CardHeader
              title="Form sections"
              description="Sections and fields are rendered in order on the applicant form."
              action={
                <Button variant="outline" size="sm" onClick={addSection}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add section
                </Button>
              }
            />
            <CardBody className="space-y-4">
              {requirements.sections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink-200 p-4 text-sm text-ink-500">
                  No sections yet. Add a section to start building the application form.
                </p>
              ) : (
                requirements.sections.map((section, sectionIndex) => (
                  <div
                    key={`section-${sectionIndex}`}
                    className="rounded-2xl border border-ink-200 p-3 sm:p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
                      <label className="block">
                        <span className="field-label">Section key</span>
                        <input
                          value={section.key ?? ''}
                          onChange={(event) =>
                            updateSection(sectionIndex, { key: event.target.value })
                          }
                          className="field-input font-mono text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="field-label">Title</span>
                        <input
                          value={section.title ?? ''}
                          onChange={(event) =>
                            updateSection(sectionIndex, { title: event.target.value })
                          }
                          className="field-input"
                        />
                      </label>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeSection(sectionIndex)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                      </Button>
                    </div>

                    <label className="mt-3 block">
                      <span className="field-label">Description (optional)</span>
                      <input
                        value={section.description ?? ''}
                        onChange={(event) =>
                          updateSection(sectionIndex, { description: event.target.value })
                        }
                        className="field-input"
                      />
                    </label>

                    <div className="mt-4 space-y-3">
                      {(section.fields ?? []).map((field, fieldIndex) => (
                        <div
                          key={`field-${sectionIndex}-${fieldIndex}`}
                          className="rounded-xl border border-ink-100 bg-ink-50/40 p-3"
                        >
                          <div className="grid gap-2 sm:grid-cols-[1fr_1.3fr_130px_auto_auto] sm:items-end">
                            <label className="block">
                              <span className="field-label">Key</span>
                              <input
                                value={field.key ?? ''}
                                onChange={(event) =>
                                  updateField(sectionIndex, fieldIndex, {
                                    key: event.target.value,
                                  })
                                }
                                className="field-input py-1.5 font-mono text-xs"
                              />
                            </label>
                            <label className="block">
                              <span className="field-label">Label</span>
                              <input
                                value={field.label ?? ''}
                                onChange={(event) =>
                                  updateField(sectionIndex, fieldIndex, {
                                    label: event.target.value,
                                  })
                                }
                                className="field-input py-1.5 text-xs"
                              />
                            </label>
                            <label className="block">
                              <span className="field-label">Type</span>
                              <select
                                value={field.type ?? 'text'}
                                onChange={(event) => {
                                  const type = event.target.value;
                                  const patch = { type };
                                  if (
                                    ['select', 'radio'].includes(type) &&
                                    !field.options?.length
                                  ) {
                                    patch.options = [{ value: 'option1', label: 'Option 1' }];
                                  }
                                  updateField(sectionIndex, fieldIndex, patch);
                                }}
                                className="field-input py-1.5 text-xs"
                              >
                                {FIELD_TYPES.map((type) => (
                                  <option key={type} value={type}>
                                    {type}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="flex items-center gap-1.5 pb-2 text-xs font-semibold text-ink-600">
                              <input
                                type="checkbox"
                                checked={Boolean(field.required)}
                                onChange={(event) =>
                                  updateField(sectionIndex, fieldIndex, {
                                    required: event.target.checked,
                                  })
                                }
                                className="h-4 w-4 rounded border-ink-300 text-brand-700"
                              />
                              Required
                            </label>
                            <button
                              type="button"
                              onClick={() => removeField(sectionIndex, fieldIndex)}
                              className="mb-1 rounded-lg p-1.5 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Remove field ${field.label || field.key}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            <label className="block">
                              <span className="field-label">Placeholder (optional)</span>
                              <input
                                value={field.placeholder ?? ''}
                                onChange={(event) =>
                                  updateField(sectionIndex, fieldIndex, {
                                    placeholder: event.target.value,
                                  })
                                }
                                className="field-input py-1.5 text-xs"
                              />
                            </label>
                            <label className="block">
                              <span className="field-label">Help text (optional)</span>
                              <input
                                value={field.help ?? ''}
                                onChange={(event) =>
                                  updateField(sectionIndex, fieldIndex, {
                                    help: event.target.value,
                                  })
                                }
                                className="field-input py-1.5 text-xs"
                              />
                            </label>
                          </div>

                          {['select', 'radio'].includes(field.type) && (
                            <label className="mt-2 block">
                              <span className="field-label">Options (one per line)</span>
                              <textarea
                                rows={3}
                                value={optionsToText(field.options)}
                                onChange={(event) =>
                                  updateField(sectionIndex, fieldIndex, {
                                    options: textToOptions(event.target.value),
                                  })
                                }
                                className="field-input py-1.5 font-mono text-xs"
                                placeholder={'tourism: Tourism\nbusiness: Business'}
                              />
                            </label>
                          )}
                        </div>
                      ))}
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-3"
                      onClick={() => addField(sectionIndex)}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add field
                    </Button>
                  </div>
                ))
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Document slots"
              description="Files applicants must upload before they can submit."
              action={
                <Button variant="outline" size="sm" onClick={addDocument}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add document
                </Button>
              }
            />
            <CardBody className="space-y-3">
              {requirements.documents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink-200 p-4 text-sm text-ink-500">
                  No document slots yet. Add a slot to request an upload from applicants.
                </p>
              ) : (
                requirements.documents.map((document, documentIndex) => (
                  <div
                    key={`document-${documentIndex}`}
                    className="rounded-xl border border-ink-100 bg-ink-50/40 p-3"
                  >
                    <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_100px_auto_auto] sm:items-end">
                      <label className="block">
                        <span className="field-label">Key</span>
                        <input
                          value={document.key ?? ''}
                          onChange={(event) =>
                            updateDocument(documentIndex, { key: event.target.value })
                          }
                          className="field-input py-1.5 font-mono text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="field-label">Label</span>
                        <input
                          value={document.label ?? ''}
                          onChange={(event) =>
                            updateDocument(documentIndex, { label: event.target.value })
                          }
                          className="field-input py-1.5 text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="field-label">Max size (MB)</span>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={document.maxSizeMB ?? 5}
                          onChange={(event) =>
                            updateDocument(documentIndex, {
                              maxSizeMB: Number(event.target.value),
                            })
                          }
                          className="field-input py-1.5 text-xs"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 pb-2 text-xs font-semibold text-ink-600">
                        <input
                          type="checkbox"
                          checked={Boolean(document.required)}
                          onChange={(event) =>
                            updateDocument(documentIndex, {
                              required: event.target.checked,
                            })
                          }
                          className="h-4 w-4 rounded border-ink-300 text-brand-700"
                        />
                        Required
                      </label>
                      <button
                        type="button"
                        onClick={() => removeDocument(documentIndex)}
                        className="mb-1 rounded-lg p-1.5 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove document ${document.label || document.key}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <label className="mt-2 block">
                      <span className="field-label">Description (optional)</span>
                      <input
                        value={document.description ?? ''}
                        onChange={(event) =>
                          updateDocument(documentIndex, { description: event.target.value })
                        }
                        className="field-input py-1.5 text-xs"
                      />
                    </label>

                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-ink-400">
                        Accepted types
                      </span>
                      {DOCUMENT_TYPES.map((type) => (
                        <label
                          key={type.value}
                          className="flex items-center gap-1.5 text-xs font-semibold text-ink-600"
                        >
                          <input
                            type="checkbox"
                            checked={(document.accept ?? []).includes(type.value)}
                            onChange={(event) =>
                              toggleDocumentType(
                                documentIndex,
                                type.value,
                                event.target.checked,
                              )
                            }
                            className="h-4 w-4 rounded border-ink-300 text-brand-700"
                          />
                          {type.label}
                        </label>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Applicant notes"
              description="Short guidance shown alongside the requirements on the visa detail page."
              action={
                <Button variant="outline" size="sm" onClick={addNote}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add note
                </Button>
              }
            />
            <CardBody className="space-y-2">
              {requirements.notes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink-200 p-4 text-sm text-ink-500">
                  No notes yet.
                </p>
              ) : (
                requirements.notes.map((note, noteIndex) => (
                  <div key={`note-${noteIndex}`} className="flex items-center gap-2">
                    <input
                      value={note}
                      onChange={(event) => updateNote(noteIndex, event.target.value)}
                      className="field-input"
                      maxLength={600}
                    />
                    <button
                      type="button"
                      onClick={() => removeNote(noteIndex)}
                      className="rounded-lg p-2 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Remove note"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'eligibility' && (
        <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader
              title="Eligibility rules"
              description="Applied by citizenship before an application can be started."
            />
            <CardBody className="space-y-4">
              <Field
                label="Default outcome"
                hint="Used for citizenships not listed below."
                error={fieldErrors.eligibility}
              >
                <select
                  value={eligibility.default}
                  onChange={(event) =>
                    setEligibility((current) => ({ ...current, default: event.target.value }))
                  }
                  className="field-input"
                >
                  <option value="eligible">Eligible</option>
                  <option value="eta">ETA / authorisation available</option>
                  <option value="not_eligible">Not eligible</option>
                </select>
              </Field>

              <Field
                label="Excluded nationalities"
                hint="ISO alpha-2 codes separated by commas. These citizens cannot apply."
              >
                <textarea
                  rows={3}
                  value={eligibility.excludedText}
                  onChange={(event) =>
                    setEligibility((current) => ({ ...current, excludedText: event.target.value }))
                  }
                  className="field-input font-mono text-xs uppercase"
                  placeholder="KP, IR, SY"
                />
              </Field>

              <Field
                label="ETA nationalities"
                hint="Citizens who can use an electronic authorisation instead of a full visa."
              >
                <textarea
                  rows={4}
                  value={eligibility.etaText}
                  onChange={(event) =>
                    setEligibility((current) => ({ ...current, etaText: event.target.value }))
                  }
                  className="field-input font-mono text-xs uppercase"
                  placeholder="GB, DE, FR, JP, AU"
                />
              </Field>

              <Field label="Applicant-facing notes" hint="Optional context shown on the visa detail page.">
                <textarea
                  rows={3}
                  value={eligibility.notes}
                  onChange={(event) =>
                    setEligibility((current) => ({ ...current, notes: event.target.value }))
                  }
                  className="field-input"
                  maxLength={1000}
                  placeholder="Eligibility is indicative only. A visa officer makes the final decision."
                />
              </Field>
            </CardBody>
          </Card>

          <Card className="self-start">
            <CardHeader title="Rule summary" />
            <CardBody className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-ink-50 px-3 py-2.5">
                <span className="text-xs text-ink-500">Default</span>
                <span className="text-xs font-bold capitalize text-ink-900">
                  {eligibility.default.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2.5">
                <span className="text-xs text-rose-700">Excluded</span>
                <span className="text-xs font-bold text-rose-800">
                  {parseCodes(eligibility.excludedText).length} countries
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-sky-50 px-3 py-2.5">
                <span className="text-xs text-sky-700">ETA</span>
                <span className="text-xs font-bold text-sky-800">
                  {parseCodes(eligibility.etaText).length} countries
                </span>
              </div>
              <p className="flex items-start gap-1.5 rounded-xl border border-ink-100 p-3 text-[11px] leading-relaxed text-ink-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Excluded nationalities take priority over ETA and default eligibility.
              </p>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'flyer' && (
        <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader
              title="Visa flyer"
              description="A single marketing image attached to this visa route."
            />
            <CardBody>
              <FlyerUploader
                flyer={flyer}
                onUpload={handleFlyerUpload}
                onRemove={handleFlyerRemove}
                disabled={!isEdit}
              />
            </CardBody>
          </Card>

          <Card className="self-start">
            <CardHeader title="Where it appears" />
            <CardBody className="space-y-3 text-sm text-ink-600">
              <ul className="space-y-2 text-xs leading-relaxed">
                <li>• Visa cards in search results and on the home page.</li>
                <li>• The top of the public visa detail page.</li>
                <li>• The admin policy catalogue thumbnail.</li>
              </ul>
              <p className="flex items-start gap-1.5 rounded-xl border border-ink-100 p-3 text-[11px] leading-relaxed text-ink-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Uploading a new flyer replaces the previous image and bumps the policy
                version. Removing a flyer deletes the stored file.
              </p>
              {isEdit && flyer && (
                <Link
                  to={`/visas/${id}`}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClasses({ variant: 'outline', size: 'sm' })}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View public page
                </Link>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'preview' && (
        <div className="mt-5 space-y-5">
          {!requirements.sections?.length ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>Add at least one application form section to preview the applicant form.</p>
            </div>
          ) : (
            <>
              <Card>
                <CardHeader
                  title="Live form preview"
                  description="Interactive preview of the published applicant form. Answers are not saved."
                  action={
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      <Eye className="h-3 w-3" aria-hidden="true" /> Preview
                    </span>
                  }
                />
                <CardBody>
                  <DynamicFormRenderer
                    requirements={requirements}
                    values={previewValues}
                    onChange={(key, value) =>
                      setPreviewValues((current) => ({ ...current, [key]: value }))
                    }
                    countries={countries}
                  />
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Applicant-facing summary"
                  description="How the requirements appear on the visa detail page."
                />
                <CardBody>
                  <RequirementsSummary requirements={requirements} />
                </CardBody>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}
