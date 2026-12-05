import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  FileWarning,
  Info,
  Lock,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';
import DynamicFormRenderer, {
  flattenFields,
  withProfilePrefills,
} from '../components/DynamicFormRenderer.jsx';
import FileDropzone from '../components/FileDropzone.jsx';
import StepIndicator from '../components/StepIndicator.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, uploadFile } from '../lib/api.js';
import { errorsFromApi, isVisible, validateFields } from '../lib/validation.js';
import {
  displayFieldValue,
  flagEmoji,
  formatDateTime,
  formatMoney,
} from '../lib/format.js';
import { cn } from '../lib/cn.js';

const STEPS = [
  { key: 'details', label: 'Application details', description: 'Answer the policy questions' },
  { key: 'documents', label: 'Documents', description: 'Upload your evidence' },
  { key: 'review', label: 'Review & submit', description: 'Pay and send for review' },
];

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <dt className="text-ink-400">{label}</dt>
      <dd className="max-w-[60%] text-right font-semibold text-ink-800">{value}</dd>
    </div>
  );
}

export default function Apply() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [application, setApplication] = useState(null);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const [applicationResult, countryResult] = await Promise.all([
          api.get(`/applications/${id}`),
          api.get('/countries?active=true'),
        ]);
        if (cancelled) return;
        const loaded = applicationResult.application;
        setApplication(loaded);
        setCountries(countryResult.countries ?? []);
        setValues(
          withProfilePrefills(
            loaded.requirements,
            loaded.submittedData ?? {},
            loaded.applicant,
          ),
        );
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Could not load this application.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const requirements = application?.requirements;
  const fields = useMemo(() => flattenFields(requirements), [requirements]);
  const countryCodes = useMemo(() => countries.map((country) => country.code), [countries]);
  const slots = requirements?.documents ?? [];
  const documentsBySlot = useMemo(
    () => new Map((application?.documents ?? []).map((document) => [document.slotKey, document])),
    [application?.documents],
  );

  const requiredMissing = useMemo(
    () =>
      slots.filter((slot) => {
        if (!slot.required) return false;
        const document = documentsBySlot.get(slot.key);
        return !document || document.status === 'rejected';
      }),
    [slots, documentsBySlot],
  );

  const uploadedRequired = slots.filter((slot) => slot.required && documentsBySlot.has(slot.key))
    .length;
  const requiredTotal = slots.filter((slot) => slot.required).length;
  const editable = Boolean(application?.capabilities?.canEdit);
  const isInfoRequest = application?.status === 'additional_info_required';

  function handleChange(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function persist({ advance = false, silent = false } = {}) {
    if (advance) {
      const nextErrors = validateFields(fields, values, countryCodes);
      if (Object.keys(nextErrors).length) {
        setErrors(nextErrors);
        toast.error('Please complete the highlighted fields before continuing.');
        const first = fields.find((field) => nextErrors[field.key]);
        if (first) {
          document
            .getElementById(`field-${first.key}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return false;
      }
    }

    setSaving(true);
    try {
      const result = await api.patch(`/applications/${id}`, { submittedData: values });
      setApplication(result.application);
      setErrors({});
      if (!silent) toast.success(advance ? 'Details saved.' : 'Draft saved.');
      if (advance) setStep(1);
      return true;
    } catch (err) {
      const fieldErrors = errorsFromApi(err);
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      toast.error(err.message || 'Could not save your application.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(slot, file, onProgress) {
    const formData = new FormData();
    formData.append('slotKey', slot.key);
    formData.append('file', file);
    const result = await uploadFile(`/applications/${id}/documents`, formData, onProgress);
    setApplication((current) => ({
      ...current,
      documents: [
        ...(current.documents ?? []).filter((document) => document.slotKey !== slot.key),
        result.document,
      ],
    }));
    toast.success(`${slot.label} uploaded.`);
  }

  async function handleDeleteDocument(document) {
    await api.delete(`/applications/${id}/documents/${document.id}`);
    setApplication((current) => ({
      ...current,
      documents: (current.documents ?? []).filter((item) => item.id !== document.id),
    }));
    toast.info('Document removed.');
  }

  async function handleSubmit() {
    if (requiredMissing.length) {
      toast.error('Upload all required documents before submitting.');
      setStep(1);
      return;
    }
    if (application.paymentStatus !== 'paid') {
      toast.error('Pay the visa fee before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isInfoRequest ? 'resubmit' : 'submit';
      const result = await api.post(`/applications/${id}/${endpoint}`);
      toast.success(
        isInfoRequest
          ? 'Application resubmitted for review.'
          : 'Application submitted. We will keep you updated.',
      );
      navigate(`/applications/${result.application.id}`, { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not submit your application.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <PageLoader label="Loading your application…" />;

  if (loadError || !application) {
    return (
      <div className="container-page py-16">
        <Card className="mx-auto max-w-lg">
          <CardBody className="text-center">
            <FileWarning className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
            <h1 className="mt-3 text-lg font-bold text-ink-900">Application unavailable</h1>
            <p className="mt-1 text-sm text-ink-500">{loadError || 'Application not found.'}</p>
            <Link to="/dashboard" className="mt-5 inline-block">
              <Button variant="outline">Back to dashboard</Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  if (!editable) {
    return (
      <div className="container-page py-16">
        <Card className="mx-auto max-w-lg">
          <CardBody className="text-center">
            <Lock className="mx-auto h-10 w-10 text-ink-400" aria-hidden="true" />
            <h1 className="mt-3 text-lg font-bold text-ink-900">This application is locked</h1>
            <p className="mt-1 text-sm text-ink-500">
              It is currently <strong>{application.statusLabel}</strong> and can no longer be
              edited. You can still view its status and documents.
            </p>
            <Link to={`/applications/${application.id}`} className="mt-5 inline-block">
              <Button variant="primary">View application</Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  const feeLabel = formatMoney(application.fee.amountCents, application.fee.currency);

  return (
    <div className="container-page py-8 lg:py-10">
      <Link
        to={`/applications/${application.id}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to application
      </Link>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700">
            {isInfoRequest ? 'Provide additional information' : 'Visa application'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
            {application.policy.name}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-500">
            <span className="text-lg">{flagEmoji(application.policy.country.code)}</span>
            {application.policy.country.name}
            <span aria-hidden="true">·</span>
            <span className="font-mono text-xs font-semibold">{application.reference}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={application.status} />
          <StatusBadge status={application.paymentStatus} />
        </div>
      </div>

      {isInfoRequest && application.decisionNote && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">The review team needs more information</p>
            <p className="mt-1 leading-relaxed">{application.decisionNote}</p>
            <p className="mt-1 text-xs text-orange-700">
              Update your answers or documents below, then resubmit.
            </p>
          </div>
        </div>
      )}

      {application.policy.isActive === false && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          This visa policy is no longer accepting new submissions. You can still save your draft,
          but submission may be blocked.
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5">
        <StepIndicator steps={STEPS} current={step} onStepClick={(index) => setStep(index)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {step === 0 && (
            <Card>
              <CardHeader
                title="Application details"
                description="Fields marked with * are required. Conditional questions appear only when relevant."
              />
              <CardBody>
                <DynamicFormRenderer
                  requirements={requirements}
                  values={values}
                  errors={errors}
                  onChange={handleChange}
                  countries={countries}
                  disabled={saving}
                />
              </CardBody>
              <div className="flex flex-col-reverse gap-2 border-t border-ink-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <Button
                  variant="outline"
                  onClick={() => persist({ silent: false })}
                  loading={saving}
                  disabled={saving}
                >
                  {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
                  Save draft
                </Button>
                <Button onClick={() => persist({ advance: true })} loading={saving} disabled={saving}>
                  Save & continue
                  {!saving && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </Button>
              </div>
            </Card>
          )}

          {step === 1 && (
            <Card>
              <CardHeader
                title="Documents"
                description="Drag files into each slot. Required documents are checked again at submission."
                action={
                  <span className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-bold text-ink-600">
                    {uploadedRequired}/{requiredTotal} required
                  </span>
                }
              />
              <CardBody className="space-y-3">
                {slots.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-ink-200 bg-ink-50 p-5 text-sm text-ink-500">
                    This visa route does not require any documents.
                  </p>
                ) : (
                  slots.map((slot) => (
                    <FileDropzone
                      key={slot.key}
                      slot={slot}
                      document={documentsBySlot.get(slot.key)}
                      onUpload={(file, onProgress) => handleUpload(slot, file, onProgress)}
                      onDelete={handleDeleteDocument}
                      disabled={saving}
                    />
                  ))
                )}
              </CardBody>
              <div className="flex flex-col-reverse gap-2 border-t border-ink-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to details
                </Button>
                <Button onClick={() => setStep(2)}>
                  Review application <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </Card>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <Card>
                <CardHeader
                  title="Review your answers"
                  description="Check everything carefully. You can go back to edit any section."
                  action={
                    <Button variant="ghost" size="sm" onClick={() => setStep(0)}>
                      Edit details
                    </Button>
                  }
                />
                <CardBody className="space-y-6">
                  {requirements.sections.map((section) => {
                    const visible = section.fields.filter((field) => isVisible(field, values));
                    if (!visible.length) return null;
                    return (
                      <div key={section.key}>
                        <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-ink-400">
                          {section.title}
                        </h3>
                        <dl className="mt-2 divide-y divide-ink-100 rounded-xl border border-ink-100">
                          {visible.map((field) => (
                            <div
                              key={field.key}
                              className="flex items-start justify-between gap-4 px-3.5 py-2.5"
                            >
                              <dt className="text-sm text-ink-500">{field.label}</dt>
                              <dd className="max-w-[60%] text-right text-sm font-semibold text-ink-900">
                                {displayFieldValue(field, values[field.key], countries)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    );
                  })}
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Documents"
                  description={`${uploadedRequired} of ${requiredTotal} required documents uploaded.`}
                  action={
                    <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                      Manage documents
                    </Button>
                  }
                />
                <CardBody>
                  {requiredMissing.length > 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                      <p className="flex items-center gap-1.5 font-bold">
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Missing required
                        documents
                      </p>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs">
                        {requiredMissing.map((slot) => (
                          <li key={slot.key}>{slot.label}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      All required documents are uploaded.
                    </p>
                  )}
                  {slots.length > 0 && (
                    <ul className="mt-3 divide-y divide-ink-100 rounded-xl border border-ink-100">
                      {slots.map((slot) => {
                        const document = documentsBySlot.get(slot.key);
                        return (
                          <li key={slot.key} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                            <span className="text-sm text-ink-600">{slot.label}</span>
                            {document ? (
                              <StatusBadge status={document.status} />
                            ) : (
                              <span className="text-xs font-medium text-ink-400">
                                {slot.required ? 'Not uploaded' : 'Optional'}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Payment & submission"
                  description="Pay by credit card, debit card, net banking or UPI."
                />
                <CardBody className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl bg-ink-50 px-4 py-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-ink-400">
                        Total visa fee
                      </p>
                      <p className="text-xl font-extrabold text-ink-900">{feeLabel}</p>
                    </div>
                    <StatusBadge status={application.paymentStatus} />
                  </div>

                  {application.paymentStatus === 'paid' ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
                      <p className="flex items-center gap-1.5 font-bold">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Payment recorded
                      </p>
                      <p className="mt-1 text-xs">
                        Reference {application.paymentReference}
                        {application.paidAt ? ` · ${formatDateTime(application.paidAt)}` : ''}
                      </p>
                      {application.payment && (
                        <p className="mt-1 text-xs">
                          {[
                            application.payment.methodLabel,
                            application.payment.card
                              ? `${application.payment.card.brand} •••• ${application.payment.card.last4}`
                              : null,
                            application.payment.bank?.name,
                            application.payment.upi?.vpaMasked,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-ink-200 p-3.5">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-ink-900">
                        <CreditCard className="h-4 w-4" aria-hidden="true" /> Pay {feeLabel} securely
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-500">
                        Choose credit card, debit card, net banking with destination-country banks,
                        or UPI where available. The sandbox gateway records the payment instantly.
                      </p>
                      <Link to={`/applications/${id}/pay`} className="mt-3 inline-block">
                        <Button>
                          <CreditCard className="h-4 w-4" aria-hidden="true" />
                          Continue to payment
                        </Button>
                      </Link>
                    </div>
                  )}

                  {application.paymentStatus === 'paid' && (
                    <div className="border-t border-ink-100 pt-4">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-ink-900">
                        <Send className="h-4 w-4" aria-hidden="true" />
                        {isInfoRequest ? 'Resubmit for review' : 'Submit for review'}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-500">
                        By submitting, you confirm the information is true and complete. Your
                        application will be locked while an officer reviews it.
                      </p>
                      <Button
                        className="mt-3"
                        size="lg"
                        onClick={handleSubmit}
                        loading={submitting}
                        disabled={submitting || requiredMissing.length > 0}
                      >
                        {!submitting && <Send className="h-4 w-4" aria-hidden="true" />}
                        {isInfoRequest ? 'Resubmit application' : 'Submit application'}
                      </Button>
                      {requiredMissing.length > 0 && (
                        <p className="mt-2 text-xs font-medium text-rose-600">
                          Upload all required documents to enable submission.
                        </p>
                      )}
                    </div>
                  )}
                </CardBody>
              </Card>

              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to documents
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky summary */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Application summary" />
            <CardBody className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-50 text-xl">
                  {flagEmoji(application.policy.country.code)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink-900">
                    {application.policy.country.name}
                  </p>
                  <p className="truncate text-xs text-ink-400">{application.policy.name}</p>
                </div>
              </div>
              <dl className="mt-3 space-y-2 border-t border-ink-100 pt-3">
                <SummaryRow label="Reference" value={application.reference} />
                <SummaryRow label="Status" value={application.statusLabel} />
                <SummaryRow label="Payment" value={application.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'} />
                <SummaryRow label="Fee" value={feeLabel} />
                <SummaryRow
                  label="Documents"
                  value={`${uploadedRequired}/${requiredTotal} required`}
                />
              </dl>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-100">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    requiredTotal > 0 && uploadedRequired === requiredTotal
                      ? 'bg-emerald-500'
                      : 'bg-brand-500',
                  )}
                  style={{
                    width: `${requiredTotal === 0 ? 100 : Math.round((uploadedRequired / requiredTotal) * 100)}%`,
                  }}
                />
              </div>
            </CardBody>
          </Card>

          <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-xs leading-relaxed text-brand-900">
            <p className="flex items-center gap-1.5 font-bold">
              <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Autosave-friendly
            </p>
            <p className="mt-1">
              Use <strong>Save draft</strong> to keep your progress. You can return any time from
              your dashboard.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
