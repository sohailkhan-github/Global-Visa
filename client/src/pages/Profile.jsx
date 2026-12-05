import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  LogOut,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import CountrySelect from '../components/CountrySelect.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { flagEmoji, formatDate, initials } from '../lib/format.js';

export default function Profile() {
  const { user, updateProfile, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: user?.fullName ?? '',
    phone: user?.phone ?? '',
    nationalityCode: user?.nationalityCode ?? '',
  });
  const [countries, setCountries] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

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

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName ?? '',
        phone: user.phone ?? '',
        nationalityCode: user.nationalityCode ?? '',
      });
    }
  }, [user]);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.';
    if (form.phone && !/^[+()\d\s-]*$/.test(form.phone)) {
      nextErrors.phone = 'Use digits, spaces, brackets, + or -.';
    }
    if (!form.nationalityCode) nextErrors.nationalityCode = 'Select your citizenship.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      await updateProfile({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        nationalityCode: form.nationalityCode,
      });
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update your profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  const citizenship = countries.find((country) => country.code === form.nationalityCode);

  return (
    <div className="container-page py-8 lg:py-10">
      <PageHeader
        eyebrow="Account"
        title="Your profile"
        description="Keep your contact details and citizenship up to date. Citizenship drives eligibility checks and pre-fills your applications."
      />

      {!user?.nationalityCode && (
        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Your citizenship is missing. Add it below before starting a visa application —
            eligibility and several form answers depend on it.
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader
            title="Personal details"
            description="These details are used to pre-fill your visa forms."
          />
          <form onSubmit={handleSubmit}>
            <CardBody className="space-y-4">
              <div>
                <label htmlFor="profile-name" className="field-label">
                  Full name
                </label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                  <input
                    id="profile-name"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(event) => update('fullName', event.target.value)}
                    className={`field-input pl-10 ${errors.fullName ? 'field-input-error' : ''}`}
                  />
                </div>
                {errors.fullName && <p className="field-error">{errors.fullName}</p>}
              </div>

              <div>
                <label htmlFor="profile-email" className="field-label">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                  <input
                    id="profile-email"
                    type="email"
                    value={user?.email ?? ''}
                    readOnly
                    disabled
                    className="field-input pl-10"
                  />
                </div>
                <p className="field-help">Email changes are not supported in this demonstration.</p>
              </div>

              <div>
                <label htmlFor="profile-phone" className="field-label">
                  Mobile number
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                  <input
                    id="profile-phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value)}
                    placeholder="+92 300 1234567"
                    className={`field-input pl-10 ${errors.phone ? 'field-input-error' : ''}`}
                  />
                </div>
                {errors.phone && <p className="field-error">{errors.phone}</p>}
              </div>

              <div>
                <label htmlFor="profile-nationality" className="field-label">
                  Citizenship
                </label>
                <CountrySelect
                  id="profile-nationality"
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
                    {citizenship
                      ? `${flagEmoji(citizenship.code)} ${citizenship.name} — used for eligibility checks.`
                      : 'Select the country that issued your passport.'}
                  </p>
                )}
              </div>
            </CardBody>
            <div className="flex items-center justify-end border-t border-ink-100 px-5 py-4 sm:px-6">
              <Button type="submit" loading={saving} disabled={saving}>
                {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
                Save changes
              </Button>
            </div>
          </form>
        </Card>

        <aside className="space-y-4">
          <Card>
            <CardBody className="text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 text-xl font-extrabold text-white shadow-sm">
                {initials(user?.fullName)}
              </span>
              <h2 className="mt-3 text-base font-extrabold text-ink-900">{user?.fullName}</h2>
              <p className="text-sm text-ink-500">{user?.email}</p>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-700">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" /> {user?.role}
              </span>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Account details" />
            <CardBody>
              <dl className="grid gap-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-400">Member since</dt>
                  <dd className="inline-flex items-center gap-1 font-semibold text-ink-800">
                    <CalendarDays className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                    {formatDate(user?.createdAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-400">Account status</dt>
                  <dd>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      <BadgeCheck className="h-3 w-3" aria-hidden="true" /> Active
                    </span>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-400">Citizenship</dt>
                  <dd className="font-semibold text-ink-800">
                    {user?.nationalityCode
                      ? `${flagEmoji(user.nationalityCode)} ${user.nationalityCode}`
                      : 'Not set'}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 rounded-lg bg-ink-50 p-2.5 text-[11px] leading-relaxed text-ink-500">
                Account ID
                <span className="mt-0.5 block break-all font-mono text-[10px] text-ink-400">
                  {user?.id}
                </span>
              </p>
            </CardBody>
          </Card>

          <Button variant="outline" className="w-full" onClick={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </Button>
        </aside>
      </div>
    </div>
  );
}
