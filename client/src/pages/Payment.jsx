import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Info,
  Landmark,
  Lock,
  Search,
  ShieldCheck,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { flagEmoji, formatDateTime, formatMoney } from '../lib/format.js';
import { cn } from '../lib/cn.js';

const METHOD_ICONS = {
  credit_card: CreditCard,
  debit_card: Wallet,
  net_banking: Landmark,
  upi: Smartphone,
};

function Field({ label, htmlFor, error, help, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="field-label">
        {label}
      </label>
      {children}
      {error ? (
        <p className="field-error">{error}</p>
      ) : help ? (
        <p className="field-help">{help}</p>
      ) : null}
    </div>
  );
}

function formatCardNumber(value) {
  const digits = value.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

function PaymentReceipt({ payment, application }) {
  if (!payment) {
    return (
      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-ink-900">No payment required</h2>
              <p className="mt-1 text-sm text-ink-500">
                This application is marked as paid
                {application.paymentReference
                  ? ` with reference ${application.paymentReference}`
                  : ''}
                .
              </p>
            </div>
          </div>
          <Link to={`/applications/${application.id}/apply`}>
            <Button>
              Continue application
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-emerald-100 bg-emerald-50 px-5 py-6 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-emerald-950">Payment successful</h2>
            <p className="mt-1 text-sm text-emerald-800">
              {formatMoney(payment.amount.amountCents, payment.amount.currency)} paid for{' '}
              {application.reference}.
            </p>
          </div>
        </div>
      </div>
      <CardBody className="space-y-4">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Method</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink-900">{payment.methodLabel}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Reference</dt>
            <dd className="mt-0.5 font-mono text-sm font-semibold text-ink-900">{payment.reference}</dd>
          </div>
          {payment.card && (
            <>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Card</dt>
                <dd className="mt-0.5 text-sm font-semibold text-ink-900">
                  {payment.card.brand} ending {payment.card.last4}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Cardholder</dt>
                <dd className="mt-0.5 text-sm font-semibold text-ink-900">
                  {payment.card.cardholderName}
                </dd>
              </div>
            </>
          )}
          {payment.bank && (
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Bank</dt>
              <dd className="mt-0.5 text-sm font-semibold text-ink-900">{payment.bank.name}</dd>
            </div>
          )}
          {payment.upi && (
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">UPI ID</dt>
              <dd className="mt-0.5 text-sm font-semibold text-ink-900">{payment.upi.vpaMasked}</dd>
            </div>
          )}
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Paid at</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink-900">
              {formatDateTime(payment.completedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Status</dt>
            <dd className="mt-0.5">
              <StatusBadge status={payment.status === 'succeeded' ? 'paid' : payment.status} />
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-2 border-t border-ink-100 pt-4 sm:flex-row">
          {application.capabilities?.canEdit && (
            <Link to={`/applications/${application.id}/apply`} className="flex-1">
              <Button className="w-full">
                Continue application
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          )}
          <Link to={`/applications/${application.id}`} className="flex-1">
            <Button variant={application.capabilities?.canEdit ? 'outline' : 'primary'} className="w-full">
              View application
            </Button>
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}

export default function Payment() {
  const { id } = useParams();
  const toast = useToast();

  const [application, setApplication] = useState(null);
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [method, setMethod] = useState('credit_card');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [bankQuery, setBankQuery] = useState('');
  const [upiId, setUpiId] = useState('');
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const [applicationResult, optionsResult] = await Promise.all([
          api.get(`/applications/${id}`),
          api.get(`/applications/${id}/payment-options`),
        ]);
        if (cancelled) return;
        setApplication(applicationResult.application);
        setOptions(optionsResult);
        setReceipt(applicationResult.application.payment ?? null);
        setCardholderName(applicationResult.application.applicant?.fullName ?? '');
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Could not load payment options.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const activeMethod = useMemo(
    () => options?.methods?.find((item) => item.id === method) ?? null,
    [options, method],
  );

  const filteredBanks = useMemo(() => {
    const banks = activeMethod?.banks ?? [];
    const query = bankQuery.trim().toLowerCase();
    if (!query) return banks;
    return banks.filter((bank) => bank.name.toLowerCase().includes(query));
  }, [activeMethod, bankQuery]);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrors({});
    setFailure(null);

    if (!activeMethod?.enabled) {
      setFailure({
        kind: 'error',
        message: activeMethod?.disabledReason ?? 'This payment method is unavailable.',
      });
      return;
    }

    const payload =
      method === 'net_banking'
        ? { method, bankCode }
        : method === 'upi'
          ? { method, upiId: upiId.trim() }
          : { method, cardholderName, cardNumber, expiry, cvv };

    setSubmitting(true);
    try {
      const result = await api.post(`/applications/${id}/pay`, payload);
      setApplication(result.application);
      setReceipt(result.payment);
      toast.success('Payment successful. You can now submit your application.');
    } catch (err) {
      const details = Array.isArray(err.details) ? err.details : [];
      if (details.length) {
        setErrors(Object.fromEntries(details.map((detail) => [detail.path, detail.message])));
      }
      if (err.details?.payment) {
        setFailure({
          kind: 'declined',
          message: err.message,
          payment: err.details.payment,
          failure: err.details.failure,
        });
      } else {
        setFailure({
          kind: 'error',
          message: err.message || 'Payment could not be completed.',
        });
      }
      toast.error(err.message || 'Payment could not be completed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <PageLoader label="Loading secure checkout…" />;

  if (loadError || !application || !options) {
    return (
      <div className="container-page py-16">
        <Card className="mx-auto max-w-lg">
          <CardBody className="text-center">
            <XCircle className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
            <h1 className="mt-3 text-lg font-bold text-ink-900">Checkout unavailable</h1>
            <p className="mt-1 text-sm text-ink-500">
              {loadError || 'Payment options could not be loaded.'}
            </p>
            <Link to={`/applications/${id}`} className="mt-5 inline-block">
              <Button variant="outline">Back to application</Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  const amountLabel = formatMoney(
    options.application.amount.amountCents,
    options.application.amount.currency,
  );
  const alreadyPaid = application.paymentStatus === 'paid';
  const canCheckout = application.capabilities?.canPay && !alreadyPaid;

  return (
    <div className="container-page py-8 lg:py-10">
      <Link
        to={`/applications/${id}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to application
      </Link>

      <PageHeader
        className="mt-3"
        eyebrow={`${options.application.country.name} · Secure checkout`}
        title={alreadyPaid ? 'Payment complete' : 'Pay visa fee'}
        description={
          alreadyPaid
            ? `Your payment reference is ${application.paymentReference}.`
            : 'Choose a payment method and complete the fee to submit your application.'
        }
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-950 px-3 py-1.5 text-xs font-bold text-white">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Sandbox gateway
          </span>
        }
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {alreadyPaid ? (
            <PaymentReceipt payment={receipt} application={application} />
          ) : (
            <>
              {!canCheckout && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-bold">Payment is not available right now</p>
                    <p className="mt-0.5 leading-relaxed">
                      {application.status !== 'draft'
                        ? 'This application has already been submitted.'
                        : 'This application does not require a payment.'}
                    </p>
                  </div>
                </div>
              )}

              {failure && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-bold">
                      {failure.kind === 'declined'
                        ? 'Payment declined'
                        : 'Payment could not be completed'}
                    </p>
                    <p className="mt-0.5 leading-relaxed">{failure.message}</p>
                    {failure.payment && (
                      <p className="mt-1 break-all font-mono text-[11px] text-rose-700">
                        Attempt {failure.payment.reference}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <Card>
                <CardHeader
                  title="Payment method"
                  description="Cards and net banking work for every destination. UPI is limited by destination country."
                />
                <CardBody>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {options.methods.map((item) => {
                      const Icon = METHOD_ICONS[item.id] ?? CreditCard;
                      const selected = method === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setMethod(item.id);
                            setErrors({});
                            setFailure(null);
                          }}
                          aria-pressed={selected}
                          className={cn(
                            'flex items-start gap-3 rounded-xl border p-3.5 text-left transition',
                            selected
                              ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100'
                              : 'border-ink-200 bg-white hover:border-brand-200 hover:bg-ink-50',
                          )}
                        >
                          <span
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                              selected ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-600',
                            )}
                          >
                            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 text-sm font-bold text-ink-900">
                              {item.label}
                              {!item.enabled && (
                                <Lock className="h-3 w-3 text-ink-400" aria-hidden="true" />
                              )}
                            </span>
                            <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">
                              {item.enabled ? item.description : item.disabledReason}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    {(method === 'credit_card' || method === 'debit_card') && (
                      <>
                        <Field
                          label="Name on card"
                          htmlFor="cardholderName"
                          error={errors.cardholderName}
                        >
                          <input
                            id="cardholderName"
                            className={cn('field-input', errors.cardholderName && 'field-input-error')}
                            value={cardholderName}
                            onChange={(event) => setCardholderName(event.target.value)}
                            autoComplete="cc-name"
                            placeholder="Ayesha Khan"
                            required
                          />
                        </Field>
                        <Field
                          label="Card number"
                          htmlFor="cardNumber"
                          error={errors.cardNumber}
                          help="Test success: 4242 4242 4242 4242 · decline: 4000 0000 0000 0002"
                        >
                          <div className="relative">
                            <CreditCard
                              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                              aria-hidden="true"
                            />
                            <input
                              id="cardNumber"
                              className={cn(
                                'field-input pl-10 font-mono tracking-wide',
                                errors.cardNumber && 'field-input-error',
                              )}
                              value={cardNumber}
                              onChange={(event) =>
                                setCardNumber(formatCardNumber(event.target.value))
                              }
                              inputMode="numeric"
                              autoComplete="cc-number"
                              placeholder="4242 4242 4242 4242"
                              required
                            />
                          </div>
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Expiry date" htmlFor="expiry" error={errors.expiry}>
                            <input
                              id="expiry"
                              className={cn(
                                'field-input font-mono',
                                errors.expiry && 'field-input-error',
                              )}
                              value={expiry}
                              onChange={(event) => setExpiry(formatExpiry(event.target.value))}
                              inputMode="numeric"
                              autoComplete="cc-exp"
                              placeholder="MM/YY"
                              maxLength={5}
                              required
                            />
                          </Field>
                          <Field
                            label="Security code"
                            htmlFor="cvv"
                            error={errors.cvv}
                            help="3 digits, or 4 for American Express."
                          >
                            <div className="relative">
                              <Lock
                                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                                aria-hidden="true"
                              />
                              <input
                                id="cvv"
                                className={cn(
                                  'field-input pl-10 font-mono',
                                  errors.cvv && 'field-input-error',
                                )}
                                value={cvv}
                                onChange={(event) =>
                                  setCvv(event.target.value.replace(/\D/g, '').slice(0, 4))
                                }
                                inputMode="numeric"
                                autoComplete="cc-csc"
                                placeholder="123"
                                required
                              />
                            </div>
                          </Field>
                        </div>
                      </>
                    )}

                    {method === 'net_banking' && (
                      <div className="space-y-3">
                        <Field label="Select your bank" htmlFor="bankSearch" error={errors.bankCode}>
                          <div className="relative">
                            <Search
                              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                              aria-hidden="true"
                            />
                            <input
                              id="bankSearch"
                              className="field-input pl-10"
                              value={bankQuery}
                              onChange={(event) => setBankQuery(event.target.value)}
                              placeholder="Search banks"
                            />
                          </div>
                        </Field>
                        <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                          {filteredBanks.map((bank) => {
                            const selected = bankCode === bank.code;
                            return (
                              <button
                                key={bank.code}
                                type="button"
                                onClick={() => setBankCode(bank.code)}
                                aria-pressed={selected}
                                className={cn(
                                  'flex items-center gap-2.5 rounded-xl border p-3 text-left text-sm font-semibold transition',
                                  selected
                                    ? 'border-brand-500 bg-brand-50 text-brand-900 ring-2 ring-brand-100'
                                    : 'border-ink-200 bg-white text-ink-700 hover:border-brand-200 hover:bg-ink-50',
                                )}
                              >
                                <span
                                  className={cn(
                                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                                    selected
                                      ? 'bg-brand-700 text-white'
                                      : 'bg-ink-100 text-ink-500',
                                  )}
                                >
                                  <Building2 className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <span className="min-w-0 truncate">{bank.name}</span>
                              </button>
                            );
                          })}
                        </div>
                        {filteredBanks.length === 0 && (
                          <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-500">
                            No banks match “{bankQuery}”.
                          </p>
                        )}
                        {activeMethod?.banksSource === 'international' && (
                          <p className="field-help">
                            This destination uses participating international banks.
                          </p>
                        )}
                      </div>
                    )}

                    {method === 'upi' && (
                      <div className="space-y-4">
                        {!activeMethod?.enabled ? (
                          <div className="flex items-start gap-2.5 rounded-xl border border-ink-200 bg-ink-50 p-4 text-sm text-ink-600">
                            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <div>
                              <p className="font-bold text-ink-900">UPI is not available</p>
                              <p className="mt-0.5 leading-relaxed">{activeMethod.disabledReason}</p>
                            </div>
                          </div>
                        ) : (
                          <>
                            <Field
                              label="UPI ID"
                              htmlFor="upiId"
                              error={errors.upiId}
                              help="Sandbox success: success@upi · failure: fail@upi"
                            >
                              <div className="relative">
                                <Smartphone
                                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                                  aria-hidden="true"
                                />
                                <input
                                  id="upiId"
                                  className={cn(
                                    'field-input pl-10',
                                    errors.upiId && 'field-input-error',
                                  )}
                                  value={upiId}
                                  onChange={(event) => setUpiId(event.target.value)}
                                  autoComplete="off"
                                  placeholder="name@okhdfcbank"
                                  required
                                />
                              </div>
                            </Field>
                            <div className="flex flex-wrap gap-1.5">
                              {activeMethod.apps.map((app) => (
                                <span
                                  key={app}
                                  className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-semibold text-ink-600"
                                >
                                  {app}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col gap-3 border-t border-ink-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="flex items-center gap-1.5 text-[11px] text-ink-500">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Card details are validated and masked. Full card numbers and CVVs are never
                        stored.
                      </p>
                      <Button
                        type="submit"
                        size="lg"
                        loading={submitting}
                        disabled={submitting || !canCheckout || !activeMethod?.enabled}
                        className="shrink-0"
                      >
                        {!submitting && <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                        Pay {amountLabel}
                      </Button>
                    </div>
                  </form>
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Sandbox test values"
                  description="This checkout simulates a payment provider. No real money is charged."
                />
                <CardBody className="space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                          <th className="pb-2 pr-3 font-semibold">Card number</th>
                          <th className="pb-2 pr-3 font-semibold">Brand</th>
                          <th className="pb-2 font-semibold">Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {options.gateway.testCards.map((card) => (
                          <tr key={card.number} className="border-b border-ink-50 last:border-0">
                            <td className="py-2 pr-3 font-mono text-ink-700">{card.number}</td>
                            <td className="py-2 pr-3 text-ink-600">{card.brand}</td>
                            <td
                              className={cn(
                                'py-2 font-semibold',
                                card.outcome === 'Success' ? 'text-emerald-700' : 'text-rose-700',
                              )}
                            >
                              {card.outcome}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[11px] leading-relaxed text-ink-500">
                    Use any future expiry date and any 3-digit CVV. Net banking always succeeds in
                    the sandbox. UPI succeeds unless the ID starts with “fail”.
                  </p>
                </CardBody>
              </Card>
            </>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Order summary" />
            <CardBody className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-50 text-2xl">
                  {flagEmoji(options.application.country.code)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink-900">
                    {options.application.country.name}
                  </p>
                  <p className="truncate text-xs text-ink-400">{options.application.policy.name}</p>
                </div>
              </div>
              <dl className="space-y-2 border-t border-ink-100 pt-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-500">Application</dt>
                  <dd className="font-mono text-xs font-semibold text-ink-800">
                    {options.application.reference}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-500">Method</dt>
                  <dd className="font-semibold text-ink-900">
                    {alreadyPaid
                      ? receipt?.methodLabel ?? application.payment?.methodLabel ?? '—'
                      : activeMethod?.label ?? '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-500">Payment status</dt>
                  <dd>
                    <StatusBadge status={application.paymentStatus} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-ink-100 pt-2.5">
                  <dt className="font-bold text-ink-900">Total</dt>
                  <dd className="text-lg font-extrabold text-ink-900">{amountLabel}</dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <div className="rounded-2xl border border-ink-100 bg-ink-50 p-4 text-xs leading-relaxed text-ink-600">
            <p className="flex items-center gap-1.5 font-bold text-ink-800">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Sandbox checkout
            </p>
            <p className="mt-1">
              The gateway is provider-agnostic and runs in test mode. Replace it with a live PSP
              adapter and verify webhooks before going to production.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
