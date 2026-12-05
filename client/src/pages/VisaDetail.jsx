import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Info,
  LogIn,
  Plane,
  ShieldAlert,
  Timer,
  Wallet,
} from 'lucide-react';
import RequirementsSummary from '../components/RequirementsSummary.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { EligibilityBadge, StatusBadge } from '../components/ui/Badge.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { flagEmoji, flyerUrl, formatMoney, processingLabel } from '../lib/format.js';

function duration(days) {
  if (!days) return '—';
  if (days % 365 === 0) return `${days / 365} year${days / 365 === 1 ? '' : 's'}`;
  if (days % 30 === 0) return `${days / 30} month${days / 30 === 1 ? '' : 's'}`;
  return `${days} day${days === 1 ? '' : 's'}`;
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-50 text-ink-500">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</p>
        <p className="text-sm font-bold text-ink-900">{value}</p>
      </div>
    </div>
  );
}

export default function VisaDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const nationalityParam = searchParams.get('nationality') || '';
  const nationality = nationalityParam || user?.nationalityCode || '';

  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (nationality) params.set('nationality', nationality);
    api
      .get(`/policies/${id}${params.toString() ? `?${params}` : ''}`)
      .then((result) => {
        if (!cancelled) setPolicy(result.policy);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'This visa policy could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, nationality]);

  async function startApplication() {
    if (!user) {
      const next = encodeURIComponent(
        `/visas/${id}${nationality ? `?nationality=${nationality}` : ''}`,
      );
      navigate(`/login?next=${next}`);
      return;
    }
    if (!user.nationalityCode) {
      toast.error('Add your citizenship to your profile before starting an application.');
      navigate('/profile');
      return;
    }
    if (policy?.eligibility?.status === 'not_eligible') return;

    setStarting(true);
    try {
      const result = await api.post('/applications', { policyId: id });
      toast.success('Application draft created. Let’s complete your details.');
      navigate(`/applications/${result.application.id}/apply`);
    } catch (err) {
      toast.error(err.message || 'Could not start this application.');
    } finally {
      setStarting(false);
    }
  }

  if (loading) return <PageLoader label="Loading visa details…" />;

  if (error || !policy) {
    return (
      <div className="container-page py-16">
        <Card className="mx-auto max-w-lg">
          <CardBody className="text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
            <h1 className="mt-3 text-lg font-bold text-ink-900">Visa route unavailable</h1>
            <p className="mt-1 text-sm text-ink-500">{error || 'This visa policy was not found.'}</p>
            <Link to="/" className="mt-5 inline-block">
              <Button variant="outline">Back to visa finder</Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  const ineligible = policy.eligibility?.status === 'not_eligible';
  const total = policy.fees?.totalCents ?? 0;

  return (
    <div className="container-page py-8 lg:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to visa finder
      </Link>

      {/* Header */}
      <div className="mt-4 overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card">
        <div className="relative bg-ink-950 px-6 py-8 text-white sm:px-8">
          <div className="absolute inset-0 bg-hero-glow" aria-hidden="true" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-4xl">
                {flagEmoji(policy.country.code)}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-200">
                    {policy.visaType.replace(/-/g, ' ')}
                  </span>
                  {policy.isActive === false && <StatusBadge status="inactive" />}
                </div>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {policy.name}
                </h1>
                <p className="mt-1 text-sm text-ink-300">
                  {policy.country.name}
                  {policy.country.region ? ` · ${policy.country.region}` : ''}
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <EligibilityBadge status={policy.eligibility?.status ?? 'eligible'} />
            </div>
          </div>
          {policy.summary && (
            <p className="relative mt-5 max-w-3xl text-sm leading-relaxed text-ink-200">
              {policy.summary}
            </p>
          )}
        </div>

        {policy.flyer?.url && (
          <div className="border-b border-ink-100 bg-ink-50">
            <img
              src={flyerUrl(policy.flyer)}
              alt={`${policy.name} flyer`}
              className="max-h-80 w-full object-cover"
            />
          </div>
        )}

        <div className="grid gap-4 border-b border-ink-100 px-6 py-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <Fact icon={Wallet} label="Total fee" value={formatMoney(total, policy.fees.currency)} />
          <Fact
            icon={CalendarClock}
            label="Processing time"
            value={processingLabel(
              policy.processingTimeDays?.min,
              policy.processingTimeDays?.max,
            )}
          />
          <Fact icon={Timer} label="Maximum stay" value={duration(policy.maxStayDays)} />
          <Fact icon={CalendarDays} label="Visa validity" value={duration(policy.validityDays)} />
        </div>

        {policy.eligibility?.reason && (
          <div
            className={
              ineligible
                ? 'flex items-start gap-2.5 border-b border-rose-100 bg-rose-50 px-6 py-3.5 text-sm text-rose-700 sm:px-8'
                : 'flex items-start gap-2.5 border-b border-brand-100 bg-brand-50 px-6 py-3.5 text-sm text-brand-800 sm:px-8'
            }
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              {policy.eligibility.reason}
              {!nationality && user && (
                <>
                  {' '}
                  <Link to="/profile" className="font-bold underline underline-offset-2">
                    Add your citizenship
                  </Link>{' '}
                  for a personalised check.
                </>
              )}
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {policy.description && (
            <Card>
              <CardHeader title="About this visa" />
              <CardBody>
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink-600">
                  {policy.description}
                </p>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader
              title="Requirements at a glance"
              description="These questions are generated from the live policy configuration."
            />
            <CardBody>
              <RequirementsSummary requirements={policy.requirements} />
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Fees" description="Charged once per application." />
            <CardBody className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-ink-600">
                <span>Government / base fee</span>
                <span className="font-semibold text-ink-800">
                  {formatMoney(policy.fees.baseCents, policy.fees.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-ink-600">
                <span>VisaFlow service fee</span>
                <span className="font-semibold text-ink-800">
                  {formatMoney(policy.fees.serviceCents, policy.fees.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-ink-100 pt-2.5">
                <span className="font-bold text-ink-900">Total</span>
                <span className="text-lg font-extrabold text-brand-800">
                  {formatMoney(total, policy.fees.currency)}
                </span>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Key facts" />
            <CardBody className="grid gap-3.5">
              <Fact
                icon={FileCheck2}
                label="Documents"
                value={`${policy.documentCount} document${policy.documentCount === 1 ? '' : 's'}`}
              />
              <Fact
                icon={Plane}
                label="Entry type"
                value={policy.entryType === 'multiple' ? 'Multiple entry' : 'Single entry'}
              />
              <Fact
                icon={Clock3}
                label="Policy version"
                value={`v${policy.version}`}
              />
            </CardBody>
          </Card>

          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            {ineligible ? (
              <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
                <p className="font-bold">Not available for your citizenship</p>
                <p className="mt-1 text-xs leading-relaxed">
                  {policy.eligibility?.reason ||
                    'This route is not open to applicants with your citizenship.'}
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm font-bold text-ink-900">
                  {user ? 'Ready to apply?' : 'Sign in to apply'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-500">
                  {user
                    ? 'Your answers are saved as a draft, so you can finish at your own pace.'
                    : 'Create a free account to save your progress and track your application.'}
                </p>
                <Button
                  className="mt-4 w-full"
                  size="lg"
                  onClick={startApplication}
                  loading={starting}
                  disabled={ineligible}
                >
                  {!starting && (user ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />)}
                  {user ? 'Start application' : 'Sign in to apply'}
                </Button>
              </>
            )}
            <div className="mt-4 flex items-start gap-2 border-t border-ink-100 pt-3 text-[11px] leading-relaxed text-ink-400">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
              Demonstration platform. Fees are simulated and no government application is filed.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
