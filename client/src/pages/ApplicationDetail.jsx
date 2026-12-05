import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Info,
  PencilLine,
  Trash2,
  UserRound,
  Wallet,
} from 'lucide-react';
import ApplicationTimeline from '../components/ApplicationTimeline.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, downloadFile } from '../lib/api.js';
import {
  NEXT_STEPS,
  displayFieldValue,
  flagEmoji,
  formatDate,
  formatDateTime,
  formatMoney,
  humanFileSize,
} from '../lib/format.js';

function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-ink-900">{value || '—'}</dd>
    </div>
  );
}

export default function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null); // 'cancel' | 'delete'
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/applications/${id}`)
      .then((result) => {
        if (!cancelled) setApplication(result.application);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load this application.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const documentBySlot = useMemo(
    () => new Map((application?.documents ?? []).map((document) => [document.slotKey, document])),
    [application?.documents],
  );

  async function handleDownload(document) {
    try {
      await downloadFile(document.downloadUrl, document.originalName);
    } catch (err) {
      toast.error(err.message || 'Download failed.');
    }
  }

  async function handleConfirm() {
    if (!confirm) return;
    setWorking(true);
    try {
      if (confirm === 'cancel') {
        const result = await api.post(`/applications/${id}/cancel`);
        setApplication(result.application);
        toast.success('Application withdrawn.');
      } else {
        await api.delete(`/applications/${id}`);
        toast.success('Draft deleted.');
        navigate('/dashboard', { replace: true });
      }
      setConfirm(null);
    } catch (err) {
      toast.error(err.message || 'This action could not be completed.');
    } finally {
      setWorking(false);
    }
  }

  if (loading) return <PageLoader label="Loading application…" />;

  if (error || !application) {
    return (
      <div className="container-page py-16">
        <Card className="mx-auto max-w-lg">
          <CardBody className="text-center">
            <FileText className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
            <h1 className="mt-3 text-lg font-bold text-ink-900">Application unavailable</h1>
            <p className="mt-1 text-sm text-ink-500">{error || 'Application not found.'}</p>
            <Link to="/dashboard" className="mt-5 inline-block">
              <Button variant="outline">Back to dashboard</Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  const { capabilities } = application;
  const nextStep = NEXT_STEPS[application.status];

  return (
    <div className="container-page py-8 lg:py-10">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to dashboard
      </Link>

      <PageHeader
        className="mt-3"
        eyebrow={`${application.policy.country.name} · ${application.policy.name}`}
        title={application.reference}
        description={`Created ${formatDateTime(application.createdAt)}`}
        actions={
          <>
            {capabilities.canEdit && (
              <Link to={`/applications/${application.id}/apply`}>
                <Button>
                  <PencilLine className="h-4 w-4" aria-hidden="true" />
                  {application.status === 'additional_info_required'
                    ? 'Provide information'
                    : 'Continue application'}
                </Button>
              </Link>
            )}
            {capabilities.canCancel && (
              <Button variant="outline" onClick={() => setConfirm('cancel')}>
                <Ban className="h-4 w-4" aria-hidden="true" /> Withdraw
              </Button>
            )}
            {application.status === 'draft' && (
              <Button variant="ghost" onClick={() => setConfirm('delete')}>
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
              </Button>
            )}
          </>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={application.status} />
        <StatusBadge status={application.paymentStatus} />
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-500 ring-1 ring-inset ring-ink-200">
          <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
          {formatMoney(application.fee.amountCents, application.fee.currency)}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-500 ring-1 ring-inset ring-ink-200">
          <span className="text-sm">{flagEmoji(application.policy.country.code)}</span>
          {application.policy.country.name}
        </span>
      </div>

      {nextStep && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm text-brand-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">What happens next</p>
            <p className="mt-0.5 leading-relaxed">{nextStep}</p>
            {capabilities.canSubmit && (
              <Link
                to={`/applications/${application.id}/apply`}
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-800 underline underline-offset-2"
              >
                Review and submit <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      )}

      {application.decisionNote && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">
              {application.status === 'rejected' ? 'Decision note' : 'Information requested'}
            </p>
            <p className="mt-0.5 leading-relaxed">{application.decisionNote}</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Application details"
              description="The answers you submitted for this visa route."
              action={
                capabilities.canEdit ? (
                  <Link to={`/applications/${application.id}/apply`}>
                    <Button variant="ghost" size="sm">
                      <PencilLine className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                    </Button>
                  </Link>
                ) : null
              }
            />
            <CardBody className="space-y-6">
              {application.requirements?.sections?.map((section) => (
                <div key={section.key}>
                  <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-ink-400">
                    {section.title}
                  </h3>
                  <dl className="mt-2 grid gap-x-6 gap-y-3 rounded-xl border border-ink-100 p-3.5 sm:grid-cols-2">
                    {section.fields.map((field) => (
                      <Detail
                        key={field.key}
                        label={field.label}
                        value={displayFieldValue(
                          field,
                          application.submittedData?.[field.key],
                        )}
                      />
                    ))}
                  </dl>
                </div>
              ))}
              {!application.requirements?.sections?.length && (
                <p className="text-sm text-ink-500">No form data recorded.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Documents"
              description={`${application.documents.length} file${application.documents.length === 1 ? '' : 's'} uploaded`}
            />
            <CardBody>
              {application.requirements?.documents?.length ? (
                <ul className="space-y-2">
                  {application.requirements.documents.map((slot) => {
                    const document = documentBySlot.get(slot.key);
                    return (
                      <li
                        key={slot.key}
                        className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-100 p-3"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-50 text-ink-500">
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-ink-800">
                            {slot.label}
                            {!slot.required && (
                              <span className="ml-1.5 text-[10px] font-bold uppercase text-ink-400">
                                Optional
                              </span>
                            )}
                          </p>
                          {document ? (
                            <p className="text-xs text-ink-400">
                              {document.originalName} · {humanFileSize(document.sizeBytes)} ·{' '}
                              {formatDate(document.uploadedAt)}
                            </p>
                          ) : (
                            <p className="text-xs text-ink-400">Not uploaded</p>
                          )}
                          {document?.status === 'rejected' && document.rejectionReason && (
                            <p className="mt-0.5 text-xs font-medium text-rose-600">
                              {document.rejectionReason}
                            </p>
                          )}
                        </div>
                        {document && (
                          <>
                            <StatusBadge status={document.status} />
                            <button
                              type="button"
                              onClick={() => handleDownload(document)}
                              className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-50 hover:text-brand-700"
                              aria-label={`Download ${slot.label}`}
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-ink-500">No documents are required for this visa.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Status history" description="Every transition is recorded for audit." />
            <CardBody>
              <ApplicationTimeline history={application.history} />
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Applicant" />
            <CardBody>
              <dl className="grid gap-3">
                <Detail label="Full name" value={application.applicant.fullName} />
                <Detail label="Email" value={application.applicant.email} />
                <Detail label="Phone" value={application.applicant.phone} />
                <Detail
                  label="Citizenship"
                  value={
                    application.applicant.nationalityCode
                      ? `${flagEmoji(application.applicant.nationalityCode)} ${application.applicant.nationalityCode}`
                      : null
                  }
                />
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Payment" />
            <CardBody>
              <dl className="grid gap-3">
                <Detail
                  label="Fee"
                  value={formatMoney(application.fee.amountCents, application.fee.currency)}
                />
                <Detail
                  label="Status"
                  value={application.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                />
                <Detail label="Method" value={application.payment?.methodLabel} />
                <Detail
                  label="Instrument"
                  value={
                    application.payment?.card
                      ? `${application.payment.card.brand} •••• ${application.payment.card.last4}`
                      : application.payment?.bank?.name ??
                        application.payment?.upi?.vpaMasked ??
                        null
                  }
                />
                <Detail label="Reference" value={application.paymentReference} />
                <Detail label="Paid at" value={formatDate(application.paidAt)} />
              </dl>
              {capabilities.canPay && (
                <Link to={`/applications/${application.id}/pay`} className="mt-4 block">
                  <Button className="w-full" variant="subtle">
                    <CreditCard className="h-4 w-4" aria-hidden="true" /> Continue to payment
                  </Button>
                </Link>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Review" />
            <CardBody>
              <dl className="grid gap-3">
                <Detail
                  label="Assigned officer"
                  value={application.assignedAgent?.fullName ?? 'Not yet assigned'}
                />
                <Detail label="Submitted" value={formatDate(application.submittedAt)} />
                <Detail label="Decision" value={formatDate(application.decidedAt)} />
                <Detail
                  label="Processing estimate"
                  value={`${application.policy.processingTimeDays.min}–${application.policy.processingTimeDays.max} days`}
                />
              </dl>
              {application.eligibility?.status && (
                <div className="mt-3 rounded-xl bg-ink-50 p-3 text-xs text-ink-600">
                  <p className="flex items-center gap-1.5 font-bold text-ink-800">
                    <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> Eligibility
                  </p>
                  <p className="mt-1 capitalize">{application.eligibility.status.replace('_', ' ')}</p>
                  {application.eligibility.reason && (
                    <p className="mt-1 leading-relaxed text-ink-500">{application.eligibility.reason}</p>
                  )}
                </div>
              )}
            </CardBody>
          </Card>

          <div className="rounded-2xl border border-ink-100 bg-white p-4 text-xs leading-relaxed text-ink-500">
            <p className="flex items-center gap-1.5 font-bold text-ink-800">
              <CalendarDays className="h-4 w-4" aria-hidden="true" /> Keep your details current
            </p>
            <p className="mt-1">
              If your passport or travel dates change, contact the review team before travelling.
            </p>
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(confirm)}
        title={confirm === 'delete' ? 'Delete this draft?' : 'Withdraw this application?'}
        description={
          confirm === 'delete'
            ? 'This permanently removes the draft and any uploaded documents. This cannot be undone.'
            : 'The application will be marked as cancelled. You will not be able to resubmit it.'
        }
        onClose={() => !working && setConfirm(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(null)} disabled={working}>
              Keep application
            </Button>
            <Button
              variant={confirm === 'delete' ? 'danger' : 'primary'}
              onClick={handleConfirm}
              loading={working}
            >
              {confirm === 'delete' ? 'Delete draft' : 'Withdraw application'}
            </Button>
          </>
        }
      >
        {confirm === 'cancel' ? (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Any fee already paid is not automatically refunded in this demonstration.
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
            <Trash2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Uploaded files will be deleted from storage.
          </p>
        )}
      </Modal>
    </div>
  );
}
