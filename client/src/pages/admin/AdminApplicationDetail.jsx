import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Info,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import ApplicationTimeline from '../../components/ApplicationTimeline.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api, downloadFile } from '../../lib/api.js';
import { errorsFromApi } from '../../lib/validation.js';
import {
  displayFieldValue,
  flagEmoji,
  formatDate,
  formatDateTime,
  formatMoney,
  humanFileSize,
  labelFor,
} from '../../lib/format.js';

const STATUS_ACTIONS = {
  under_review: {
    label: 'Start review',
    description: 'Move this application into active review.',
    icon: ClipboardCheck,
    variant: 'secondary',
  },
  approved: {
    label: 'Approve visa',
    description: 'Issue an approval decision to the applicant.',
    icon: CheckCircle2,
    variant: 'primary',
  },
  rejected: {
    label: 'Reject application',
    description: 'Decline the application with a decision note.',
    icon: XCircle,
    variant: 'danger',
  },
  additional_info_required: {
    label: 'Request information',
    description: 'Ask the applicant to update details or documents.',
    icon: AlertTriangle,
    variant: 'outline',
  },
};

function actionFor(status) {
  return (
    STATUS_ACTIONS[status] ?? {
      label: labelFor(status),
      description: 'Move this application to the next workflow stage.',
      icon: ClipboardCheck,
      variant: 'outline',
    }
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-ink-900">{value || '—'}</dd>
    </div>
  );
}

export default function AdminApplicationDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [application, setApplication] = useState(null);
  const [nextStatuses, setNextStatuses] = useState([]);
  const [countries, setCountries] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [decision, setDecision] = useState(null); // next status awaiting confirmation
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [deciding, setDeciding] = useState(false);

  const [rejectDoc, setRejectDoc] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [verifyingId, setVerifyingId] = useState(null);
  const [assigning, setAssigning] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState('');
  const [resendingId, setResendingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [applicationResult, countryResult] = await Promise.all([
          api.get(`/admin/applications/${id}`),
          api.get('/countries'),
        ]);
        if (cancelled) return;
        setApplication(applicationResult.application);
        setCountries(countryResult.countries ?? []);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load this application.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!isAdmin) return;
    api
      .get('/admin/users')
      .then((data) =>
        setStaff((data.users ?? []).filter((user) => ['agent', 'admin'].includes(user.role))),
      )
      .catch(() => setStaff([]));
  }, [isAdmin]);

  // Staff transitions are configuration, so ask the workflow API instead of
  // mirroring the state machine in the client.
  useEffect(() => {
    const status = application?.status;
    if (!status) {
      setNextStatuses([]);
      return undefined;
    }

    let cancelled = false;
    api
      .get(`/admin/workflow/next/${status}`)
      .then((data) => {
        if (!cancelled) setNextStatuses(data.statuses ?? []);
      })
      .catch(() => {
        if (!cancelled) setNextStatuses([]);
      });

    return () => {
      cancelled = true;
    };
  }, [application?.status]);

  async function loadNotifications() {
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const data = await api.get(`/admin/email-notifications?applicationId=${id}&limit=50`);
      setNotifications(data.items ?? []);
    } catch (err) {
      setNotificationsError(err.message || 'Could not load email notifications.');
    } finally {
      setNotificationsLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  function openDecision(status) {
    setDecision(status);
    setNote('');
    setNoteError('');
  }

  async function submitDecision() {
    if (!decision) return;
    const needsNote = ['rejected', 'additional_info_required'].includes(decision);
    if (needsNote && !note.trim()) {
      setNoteError(
        decision === 'rejected'
          ? 'Add a decision note explaining the rejection.'
          : 'Explain what additional information is required.',
      );
      return;
    }

    setDeciding(true);
    setNoteError('');
    try {
      const result = await api.patch(`/admin/applications/${id}/status`, {
        status: decision,
        note: note.trim() || undefined,
      });
      setApplication(result.application);
      toast.success(`Application moved to ${STATUS_ACTIONS[decision]?.label ?? decision}.`);
      setDecision(null);
      await loadNotifications();
    } catch (err) {
      const fieldErrors = errorsFromApi(err);
      setNoteError(fieldErrors.note || err.message || 'The status could not be updated.');
    } finally {
      setDeciding(false);
    }
  }

  async function verifyDocument(document, status, reason) {
    setVerifyingId(document.id);
    try {
      const result = await api.patch(`/admin/documents/${document.id}/verify`, {
        status,
        reason: reason || undefined,
      });
      setApplication((current) => ({
        ...current,
        documents: (current.documents ?? []).map((item) =>
          item.id === result.document.id ? result.document : item,
        ),
      }));
      toast.success(
        status === 'verified' ? 'Document marked as verified.' : 'Document rejected.',
      );
      setRejectDoc(null);
      setRejectReason('');
    } catch (err) {
      if (status === 'rejected') {
        setRejectError(err.message || 'The document could not be rejected.');
      } else {
        toast.error(err.message || 'The document could not be verified.');
      }
    } finally {
      setVerifyingId(null);
    }
  }

  function openRejectDocument(document) {
    setRejectDoc(document);
    setRejectReason('');
    setRejectError('');
  }

  async function handleAssign(agentId) {
    setAssigning(true);
    try {
      const result = await api.patch(`/admin/applications/${id}/assign`, {
        agentId: agentId || null,
      });
      setApplication(result.application);
      toast.success(agentId ? 'Application assigned.' : 'Assignment removed.');
    } catch (err) {
      toast.error(err.message || 'Could not update the assignment.');
    } finally {
      setAssigning(false);
    }
  }

  async function handleResend(notification) {
    setResendingId(notification.id);
    try {
      await api.post(`/admin/email-notifications/${notification.id}/resend`);
      toast.success(`Email re-sent to ${notification.recipientEmail}.`);
    } catch (err) {
      toast.error(err.message || 'The email could not be resent.');
    } finally {
      setResendingId(null);
      await loadNotifications();
    }
  }

  if (loading) return <PageLoader label="Loading application…" />;

  if (error || !application) {
    return (
      <div>
        <Link
          to="/admin/applications"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-brand-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to review queue
        </Link>
        <Card className="mx-auto mt-6 max-w-lg">
          <CardBody className="text-center">
            <FileText className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
            <h1 className="mt-3 text-lg font-bold text-ink-900">Application unavailable</h1>
            <p className="mt-1 text-sm text-ink-500">{error || 'Application not found.'}</p>
            <Link to="/admin/applications" className="mt-5 inline-block">
              <Button variant="outline">Back to queue</Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  const activeDecision = decision ? actionFor(decision) : null;
  const noteRequired = decision && ['rejected', 'additional_info_required'].includes(decision);

  return (
    <div>
      <Link
        to="/admin/applications"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to review queue
      </Link>

      <PageHeader
        className="mt-3"
        eyebrow={`${application.policy.country.name} · ${application.policy.name}`}
        title={application.reference}
        description={`Applicant: ${application.applicant.fullName} · Created ${formatDateTime(
          application.createdAt,
        )}`}
        actions={
          <>
            <StatusBadge status={application.status} />
            <StatusBadge status={application.paymentStatus} />
          </>
        }
      />

      {application.decisionNote && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Latest decision note</p>
            <p className="mt-0.5 leading-relaxed">{application.decisionNote}</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              title="Submitted information"
              description="Answers recorded against the published policy."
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
                          countries,
                        )}
                      />
                    ))}
                  </dl>
                </div>
              ))}
              {!application.requirements?.sections?.length && (
                <p className="text-sm text-ink-500">No form data has been recorded yet.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Documents"
              description="Verify evidence or reject a file with a clear reason for the applicant."
              action={
                <span className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-bold text-ink-600">
                  {application.documents.length} uploaded
                </span>
              }
            />
            <CardBody className="space-y-2">
              {application.requirements?.documents?.length ? (
                application.requirements.documents.map((slot) => {
                  const document = documentBySlot.get(slot.key);
                  return (
                    <div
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={document.status} />
                          <button
                            type="button"
                            onClick={() => handleDownload(document)}
                            className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-50 hover:text-brand-700"
                            aria-label={`Download ${slot.label}`}
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {document.status !== 'verified' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => verifyDocument(document, 'verified')}
                              loading={verifyingId === document.id}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verify
                            </Button>
                          )}
                          {document.status !== 'rejected' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              onClick={() => openRejectDocument(document)}
                              disabled={verifyingId === document.id}
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Reject
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-ink-500">This visa route requires no documents.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Status history"
              description="Every transition and assignment is recorded for audit."
            />
            <CardBody>
              <ApplicationTimeline history={application.history} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Email notifications"
              description="Status-change emails sent to the customer, admins, internal sub-users and the routing mailbox."
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={loadNotifications}
                  loading={notificationsLoading}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
                </Button>
              }
            />
            <CardBody>
              {notificationsError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {notificationsError}
                </p>
              ) : notificationsLoading && notifications.length === 0 ? (
                <p className="text-sm text-ink-500">Loading email delivery history…</p>
              ) : notifications.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink-200 bg-ink-50 p-3 text-xs leading-relaxed text-ink-500">
                  No status-change emails have been recorded for this application yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {notifications.map((notification) => (
                    <li
                      key={notification.id}
                      className="rounded-xl border border-ink-100 p-3"
                    >
                      <div className="flex flex-wrap items-start gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-50 text-ink-500">
                          <Mail className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink-800">
                            {notification.recipientEmail}
                          </p>
                          <p className="truncate text-xs text-ink-400">
                            {notification.subject}
                          </p>
                        </div>
                        <StatusBadge status={notification.audience} />
                        <StatusBadge status={notification.status} />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-400">
                        <span>{notification.recipientName || 'Unnamed recipient'}</span>
                        <span>→ {labelFor(notification.toStatus)}</span>
                        <span className="uppercase tracking-wide">{notification.provider}</span>
                        <span>Queued {formatDateTime(notification.createdAt)}</span>
                        {notification.sentAt && (
                          <span>Sent {formatDateTime(notification.sentAt)}</span>
                        )}
                        {isAdmin && notification.status !== 'sent' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="ml-auto"
                            onClick={() => handleResend(notification)}
                            loading={resendingId === notification.id}
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Resend
                          </Button>
                        )}
                      </div>

                      {notification.error && (
                        <p className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                          {notification.error}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <Card>
            <CardHeader title="Decision" description="Update the application workflow." />
            <CardBody className="space-y-2">
              {nextStatuses.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink-200 bg-ink-50 p-3 text-xs leading-relaxed text-ink-500">
                  This application is in a terminal state. No further workflow actions are
                  available.
                </p>
              ) : (
                nextStatuses.map((status) => {
                  const action = actionFor(status);
                  const Icon = action.icon;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => openDecision(status)}
                      className="flex w-full items-start gap-3 rounded-xl border border-ink-100 p-3 text-left transition hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-50 text-ink-500">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-ink-900">{action.label}</span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-400">
                          {action.description}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </CardBody>
          </Card>

          {isAdmin && (
            <Card>
              <CardHeader title="Assignment" description="Route this case to a reviewer." />
              <CardBody>
                <label htmlFor="assigned-agent" className="field-label">
                  Assigned officer
                </label>
                <select
                  id="assigned-agent"
                  className="field-input"
                  value={application.assignedAgent?.id ?? ''}
                  onChange={(event) => handleAssign(event.target.value)}
                  disabled={assigning}
                >
                  <option value="">Unassigned</option>
                  {staff.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} ({member.role})
                    </option>
                  ))}
                </select>
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-400">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {assigning ? 'Saving assignment…' : 'Agents are assigned automatically on review.'}
                </p>
              </CardBody>
            </Card>
          )}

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
                      ? `${flagEmoji(application.applicant.nationalityCode)} ${
                          application.applicant.nationalityCode
                        }`
                      : null
                  }
                />
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Payment & route" />
            <CardBody>
              <dl className="grid gap-3">
                <Detail
                  label="Fee"
                  value={formatMoney(application.fee.amountCents, application.fee.currency)}
                />
                <Detail label="Payment method" value={application.payment?.methodLabel} />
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
                <Detail label="Payment reference" value={application.paymentReference} />
                <Detail label="Paid at" value={formatDate(application.paidAt)} />
                <Detail
                  label="Processing estimate"
                  value={`${application.policy.processingTimeDays.min}–${application.policy.processingTimeDays.max} days`}
                />
                <Detail label="Submitted" value={formatDate(application.submittedAt)} />
                <Detail label="Decision" value={formatDate(application.decidedAt)} />
              </dl>
              <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
                <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Payments run through a sandbox gateway. Full card numbers and CVVs are never stored;
                only the method, masked instrument and gateway reference are kept.
              </p>
            </CardBody>
          </Card>
        </aside>
      </div>

      <Modal
        open={Boolean(decision)}
        title={activeDecision?.label ?? 'Update status'}
        description={
          activeDecision
            ? `Move ${application.reference} to “${activeDecision.label}”.`
            : undefined
        }
        onClose={() => !deciding && setDecision(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setDecision(null)} disabled={deciding}>
              Cancel
            </Button>
            <Button
              variant={decision === 'rejected' ? 'danger' : 'primary'}
              onClick={submitDecision}
              loading={deciding}
            >
              Confirm
            </Button>
          </>
        }
      >
        <label htmlFor="decision-note" className="field-label">
          {noteRequired ? 'Note to applicant' : 'Internal note (optional)'}
          {noteRequired && <span className="ml-1 text-rose-500">*</span>}
        </label>
        <textarea
          id="decision-note"
          rows={4}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setNoteError('');
          }}
          className={`field-input ${noteError ? 'field-input-error' : ''}`}
          placeholder={
            decision === 'rejected'
              ? 'Explain why the application was rejected…'
              : decision === 'additional_info_required'
                ? 'Tell the applicant exactly what to provide…'
                : 'Optional note for the audit trail…'
          }
        />
        {noteError && (
          <p className="field-error" role="alert">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {noteError}
          </p>
        )}
        {decision === 'approved' && (
          <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800">
            The applicant will see an approved status and your note immediately.
          </p>
        )}
      </Modal>

      <Modal
        open={Boolean(rejectDoc)}
        title="Reject this document?"
        description={
          rejectDoc
            ? `${rejectDoc.originalName} will be marked as rejected and the applicant asked to re-upload it.`
            : undefined
        }
        onClose={() => !verifyingId && setRejectDoc(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectDoc(null)} disabled={Boolean(verifyingId)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={verifyingId === rejectDoc?.id}
              onClick={() => {
                if (!rejectReason.trim()) {
                  setRejectError('Add a reason so the applicant knows what to fix.');
                  return;
                }
                verifyDocument(rejectDoc, 'rejected', rejectReason.trim());
              }}
            >
              Reject document
            </Button>
          </>
        }
      >
        <label htmlFor="reject-reason" className="field-label">
          Reason <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="reject-reason"
          rows={3}
          value={rejectReason}
          onChange={(event) => {
            setRejectReason(event.target.value);
            setRejectError('');
          }}
          className={`field-input ${rejectError ? 'field-input-error' : ''}`}
          placeholder="e.g. The scan is blurry — upload a colour copy of the photo page."
        />
        {rejectError && (
          <p className="field-error" role="alert">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {rejectError}
          </p>
        )}
      </Modal>
    </div>
  );
}
