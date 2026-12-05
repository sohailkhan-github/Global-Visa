import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  Plane,
  UserRound,
} from 'lucide-react';
import CountrySelect from '../components/CountrySelect.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';

function safeNext(value) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null;
}

const INITIAL = {
  fullName: '',
  email: '',
  phone: '',
  nationalityCode: '',
  password: '',
  confirmPassword: '',
};

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [form, setForm] = useState(INITIAL);
  const [countries, setCountries] = useState([]);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (user) navigate(next || '/dashboard', { replace: true });
  }, [user, next, navigate]);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/countries?active=true')
      .then((result) => {
        if (!cancelled) setCountries(result.countries ?? []);
      })
      .catch(() => {
        if (!cancelled) setCountries([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function validate() {
    const nextErrors = {};
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (form.phone && !/^[+()\d\s-]*$/.test(form.phone)) {
      nextErrors.phone = 'Use digits, spaces, brackets, + or -.';
    }
    if (!form.nationalityCode) nextErrors.nationalityCode = 'Select your citizenship.';
    if (form.password.length < 10) {
      nextErrors.password = 'Use at least 10 characters.';
    } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      nextErrors.password = 'Include at least one letter and one number.';
    }
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const created = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        nationalityCode: form.nationalityCode,
        password: form.password,
      });
      toast.success(`Welcome to VisaFlow, ${created.fullName.split(' ')[0]}.`);
      navigate(next || '/dashboard', { replace: true });
    } catch (err) {
      setFormError(err.message || 'Could not create your account.');
    } finally {
      setSubmitting(false);
    }
  }

  const passwordChecks = [
    { label: '10+ characters', met: form.password.length >= 10 },
    { label: 'Contains a letter', met: /[A-Za-z]/.test(form.password) },
    { label: 'Contains a number', met: /\d/.test(form.password) },
  ];

  return (
    <div className="container-page py-10 lg:py-14">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-soft lg:grid-cols-[0.9fr_1.1fr]">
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
              <h1 className="text-3xl font-extrabold leading-tight">
                One account.
                <br />
                Every visa.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink-300">
                Save drafts, upload documents securely and track every application from a single
                dashboard.
              </p>
            </div>

            <ol className="mt-8 space-y-4">
              {[
                ['Create your profile', 'Add your citizenship for personalised eligibility.'],
                ['Start an application', 'Answer only the questions that apply to your visa.'],
                ['Track the decision', 'Follow review status and respond to requests.'],
              ].map(([title, text], index) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-xs font-extrabold text-brand-200">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-300">{text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-200">
                <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Free to create an account
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-300">
                You only pay a visa fee when you are ready to submit an application.
              </p>
            </div>
          </div>
        </div>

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
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-900">
              Create your account
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              It takes less than a minute. All fields marked * are required.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="register-name" className="field-label">
                Full name *
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(event) => update('fullName', event.target.value)}
                  placeholder="As shown on your passport"
                  className={`field-input pl-10 ${errors.fullName ? 'field-input-error' : ''}`}
                  aria-invalid={Boolean(errors.fullName)}
                />
              </div>
              {errors.fullName && <p className="field-error">{errors.fullName}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="register-email" className="field-label">
                  Email address *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => update('email', event.target.value)}
                    placeholder="you@example.com"
                    className={`field-input pl-10 ${errors.email ? 'field-input-error' : ''}`}
                    aria-invalid={Boolean(errors.email)}
                  />
                </div>
                {errors.email && <p className="field-error">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="register-phone" className="field-label">
                  Mobile number
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                  <input
                    id="register-phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value)}
                    placeholder="+92 300 1234567"
                    className={`field-input pl-10 ${errors.phone ? 'field-input-error' : ''}`}
                    aria-invalid={Boolean(errors.phone)}
                  />
                </div>
                {errors.phone && <p className="field-error">{errors.phone}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="register-nationality" className="field-label">
                Citizenship *
              </label>
              <CountrySelect
                id="register-nationality"
                countries={countries}
                value={form.nationalityCode}
                onChange={(value) => update('nationalityCode', value)}
                invalid={Boolean(errors.nationalityCode)}
                placeholder="Select your citizenship"
              />
              {errors.nationalityCode ? (
                <p className="field-error">{errors.nationalityCode}</p>
              ) : (
                <p className="field-help">
                  Used to check eligibility for each destination. You can change it later.
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="register-password" className="field-label">
                  Password *
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    placeholder="Create a password"
                    className={`field-input px-10 ${errors.password ? 'field-input-error' : ''}`}
                    aria-invalid={Boolean(errors.password)}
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
                {errors.password && <p className="field-error">{errors.password}</p>}
              </div>

              <div>
                <label htmlFor="register-confirm" className="field-label">
                  Confirm password *
                </label>
                <input
                  id="register-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={(event) => update('confirmPassword', event.target.value)}
                  placeholder="Repeat your password"
                  className={`field-input ${errors.confirmPassword ? 'field-input-error' : ''}`}
                  aria-invalid={Boolean(errors.confirmPassword)}
                />
                {errors.confirmPassword && (
                  <p className="field-error">{errors.confirmPassword}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1.5 rounded-xl bg-ink-50 px-3.5 py-2.5">
              {passwordChecks.map((check) => (
                <span
                  key={check.label}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    check.met ? 'text-emerald-700' : 'text-ink-400'
                  }`}
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {check.label}
                </span>
              ))}
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
                {formError}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={submitting}>
              {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-500">
            Already have an account?{' '}
            <Link
              to={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}
              className="font-bold text-brand-700 hover:text-brand-800"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
