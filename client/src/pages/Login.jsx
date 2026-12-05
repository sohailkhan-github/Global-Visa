import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Plane,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const DEMO_ACCOUNTS = [
  { role: 'Applicant', email: 'applicant@visaflow.dev', password: 'Applicant@12345' },
  { role: 'Visa agent', email: 'agent@visaflow.dev', password: 'Agent@12345' },
  { role: 'Administrator', email: 'admin@visaflow.dev', password: 'Admin@12345' },
];

function safeNext(value) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null;
}

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const next = safeNext(searchParams.get('next'));

  useEffect(() => {
    if (!user) return;
    navigate(next || (user.role === 'applicant' ? '/dashboard' : '/admin'), { replace: true });
  }, [user, next, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      toast.success(`Welcome back, ${signedIn.fullName.split(' ')[0]}.`);
      navigate(next || (signedIn.role === 'applicant' ? '/dashboard' : '/admin'), {
        replace: true,
      });
    } catch (err) {
      setError(err.message || 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function useDemo(account) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  return (
    <div className="container-page py-10 lg:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-soft lg:grid-cols-[0.95fr_1.05fr]">
        {/* Brand panel */}
        <div className="relative hidden overflow-hidden bg-ink-950 p-9 text-white lg:block">
          <div className="absolute inset-0 bg-hero-glow" aria-hidden="true" />
          <div className="relative flex h-full flex-col">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white">
                <Plane className="h-5 w-5 -rotate-45" aria-hidden="true" />
              </span>
              <span className="text-xl font-extrabold tracking-tight">VisaFlow</span>
            </Link>

            <div className="mt-12">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-200">
                <Sparkles className="h-3 w-3" aria-hidden="true" /> Demo workspace
              </span>
              <h1 className="mt-4 text-3xl font-extrabold leading-tight">
                Your visa journey,
                <br />
                all in one place.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink-300">
                Sign in to continue an application, upload documents or review cases in the
                operations console.
              </p>
            </div>

            <ul className="mt-8 space-y-3 text-sm text-ink-200">
              {[
                'Policy-driven forms for every destination',
                'Secure, authenticated document uploads',
                'Live review status and decision notes',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand-200">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Security
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-300">
                Short-lived access tokens, rotating refresh cookies and role-based access
                control protect every request.
              </p>
            </div>
          </div>
        </div>

        {/* Form panel */}
        <div className="p-6 sm:p-9">
          <div className="lg:hidden">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-white">
                <Plane className="h-5 w-5 -rotate-45" aria-hidden="true" />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-ink-900">VisaFlow</span>
            </Link>
          </div>

          <div className="mt-6 lg:mt-0">
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-900">Welcome back</h2>
            <p className="mt-1 text-sm text-ink-500">
              Sign in with your email and password to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="field-label">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="field-input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="field-label">
                Password
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Your password"
                  className="field-input px-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
                {error}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={submitting}>
              {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              Sign in
            </Button>
          </form>

          <div className="mt-6 rounded-xl border border-ink-100 bg-ink-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-400">
              Demo accounts — tap to fill
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => useDemo(account)}
                  className="rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 transition hover:border-brand-300 hover:text-brand-800"
                >
                  {account.role}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-400">
              Applicant: applicant@visaflow.dev · Agent: agent@visaflow.dev · Admin:
              admin@visaflow.dev
            </p>
          </div>

          <p className="mt-6 text-center text-sm text-ink-500">
            New to VisaFlow?{' '}
            <Link
              to={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}
              className="font-bold text-brand-700 hover:text-brand-800"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
