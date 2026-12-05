import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  ClipboardCheck,
  Compass,
  FileSearch,
  Globe2,
  LayoutDashboard,
  Plane,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import VisaFinder from '../components/VisaFinder.jsx';
import Button, { buttonClasses } from '../components/ui/Button.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { flagEmoji } from '../lib/format.js';

const STEPS = [
  {
    icon: Search,
    title: 'Find your route',
    text: 'Tell us your citizenship and destination. We match you against live, database-driven visa policies and show eligibility instantly.',
  },
  {
    icon: ClipboardCheck,
    title: 'Complete one smart form',
    text: 'Each visa renders its own requirements, conditional questions and document checklist — no confusing PDFs or generic forms.',
  },
  {
    icon: BadgeCheck,
    title: 'Track every step',
    text: 'Upload documents securely, pay the fee and follow your application from submission through to a decision.',
  },
];

function HeroPreview() {
  const steps = [
    { label: 'Application submitted', status: 'submitted', done: true },
    { label: 'Documents verified', status: 'under_review', done: true },
    { label: 'Decision', status: 'approved', done: false },
  ];

  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -right-5 -top-5 h-24 w-24 rounded-full bg-brand-500/25 blur-2xl" aria-hidden="true" />
      <div className="relative rounded-3xl border border-white/15 bg-white/[0.07] p-2.5 shadow-glow backdrop-blur">
        <div className="rounded-2xl bg-white p-5 text-ink-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Plane className="h-4.5 w-4.5 -rotate-45" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-ink-900">VSA-2026-DEMO01</p>
                <p className="text-[10px] text-ink-400">United States · B-1/B-2</p>
              </div>
            </div>
            <StatusBadge status="under_review" />
          </div>

          <div className="mt-5 space-y-3">
            {steps.map((step) => (
              <div key={step.label} className="flex items-center gap-3">
                <span
                  className={
                    step.done
                      ? 'flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white'
                      : 'flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink-200 bg-white'
                  }
                >
                  {step.done && <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                </span>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-ink-800">{step.label}</p>
                </div>
                <span className="text-[10px] font-medium text-ink-400">
                  {step.done ? 'Complete' : 'In progress'}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl bg-ink-50 p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-ink-500">
              <span>Documents</span>
              <span className="text-brand-700">4 of 5 uploaded</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-200">
              <div className="h-full w-4/5 rounded-full bg-brand-500" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  const location = useLocation();
  const [destinations, setDestinations] = useState([]);

  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      window.setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, [location.hash]);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/countries?active=true&hasPolicies=true')
      .then((result) => {
        if (cancelled) return;
        const sorted = [...(result.countries ?? [])].sort(
          (a, b) => b.policyCount - a.policyCount || a.name.localeCompare(b.name),
        );
        setDestinations(sorted.slice(0, 8));
      })
      .catch(() => {
        if (!cancelled) setDestinations([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <div className="absolute inset-0 bg-hero-glow" aria-hidden="true" />
        <div
          className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:56px_56px]"
          aria-hidden="true"
        />
        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-[1.08fr_0.92fr] lg:py-20">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Worldwide visa processing
            </span>
            <h1 className="mt-5 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Visas without the
              <span className="bg-gradient-to-r from-brand-300 via-brand-200 to-white bg-clip-text text-transparent"> guesswork.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-200 sm:text-lg">
              Discover the right route, complete a form tailored to your destination and follow
              every step of your application — all in one secure place.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a href="#finder" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
                <Compass className="h-5 w-5" aria-hidden="true" />
                Find my visa
              </a>
              {user ? (
                <Link
                  to="/dashboard"
                  className={buttonClasses({
                    variant: 'outline',
                    size: 'lg',
                    className: 'border-white/20 bg-white/5 text-white hover:border-white/30 hover:bg-white/10',
                  })}
                >
                  <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
                  My applications
                </Link>
              ) : (
                <Link
                  to="/register"
                  className={buttonClasses({
                    variant: 'outline',
                    size: 'lg',
                    className: 'border-white/20 bg-white/5 text-white hover:border-white/30 hover:bg-white/10',
                  })}
                >
                  Create an account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>

            <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {[
                ['100+', 'Countries covered'],
                ['11', 'Live visa routes'],
                ['Live', 'Status tracking'],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="text-xl font-extrabold text-white sm:text-2xl">{value}</dt>
                  <dd className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-ink-300">
                    {label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="animate-fade-up [animation-delay:120ms]">
            <HeroPreview />
          </div>
        </div>
      </section>

      {/* Finder */}
      <section id="finder" className="container-page relative z-10 -mt-6 scroll-mt-24 pb-4">
        <VisaFinder />
      </section>

      {/* How it works */}
      <section id="how-it-works" className="container-page scroll-mt-24 py-16 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700">How it works</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            From research to approval, one clear path
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-500 sm:text-base">
            VisaFlow replaces scattered checklists and email threads with a single,
            policy-driven workflow for applicants and visa teams.
          </p>
        </div>

        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="relative rounded-2xl border border-ink-100 bg-white p-6 shadow-card"
              >
                <span className="absolute right-5 top-5 text-4xl font-extrabold text-ink-100">
                  0{index + 1}
                </span>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="h-5.5 w-5.5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-bold text-ink-900">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{step.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Destinations */}
      <section id="destinations" className="scroll-mt-24 border-y border-ink-100 bg-white py-16 lg:py-20">
        <div className="container-page">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700">
                Popular destinations
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900">
                Start with a destination
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">
                Explore active visa routes by country. Every policy is maintained in the
                database and rendered dynamically.
              </p>
            </div>
            <a href="#finder" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
              <Globe2 className="h-4 w-4" aria-hidden="true" /> All destinations
            </a>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {destinations.map((country) => (
              <Link
                key={country.code}
                to={`/?destination=${country.code}#finder`}
                className="group flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-50 text-2xl">
                  {flagEmoji(country.code)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink-900 group-hover:text-brand-800">
                    {country.name}
                  </p>
                  <p className="text-[11px] text-ink-400">
                    {country.policyCount} visa route{country.policyCount === 1 ? '' : 's'}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden="true" />
              </Link>
            ))}
            {!destinations.length &&
              Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="h-[76px] animate-pulse rounded-2xl bg-ink-50" />
              ))}
          </div>
        </div>
      </section>

      {/* For applicants / teams */}
      <section className="container-page py-16 lg:py-20">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-ink-100 bg-white p-7 shadow-card sm:p-9">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <FileSearch className="h-5.5 w-5.5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-ink-900">For applicants</h2>
            <ul className="mt-4 space-y-3 text-sm text-ink-600">
              {[
                'Personalised eligibility based on your citizenship',
                'One dynamic form that adapts to each visa policy',
                'Drag-and-drop document uploads with validation',
                'Live status timeline and clear next steps',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <Link to="/register" className={buttonClasses({ variant: 'primary', className: 'mt-6' })}>
              Start an application <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="rounded-3xl bg-ink-900 p-7 text-white shadow-soft sm:p-9">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-brand-200">
              <ShieldCheck className="h-5.5 w-5.5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-2xl font-extrabold">For visa teams</h2>
            <ul className="mt-4 space-y-3 text-sm text-ink-200">
              {[
                'Review queue with assignment and workload controls',
                'Approve, reject or request more information with notes',
                'Verify each uploaded document individually',
                'Publish policy changes without deploying code',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              to="/login"
              className={buttonClasses({
                variant: 'outline',
                className: 'mt-6 border-white/20 bg-white/5 text-white hover:border-white/30 hover:bg-white/10',
              })}
            >
              Open the admin console <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page pb-4">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-800 to-ink-900 px-6 py-10 text-white shadow-soft sm:px-10 sm:py-12">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-400/20 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-extrabold sm:text-3xl">Ready to plan your next trip?</h2>
              <p className="mt-2 text-sm leading-relaxed text-brand-100">
                Create a free account, check your eligibility and start your application in
                minutes. Demonstration platform — payments are simulated.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={user ? '/dashboard' : '/register'}
                className={buttonClasses({ variant: 'secondary', size: 'lg', className: 'bg-white text-ink-900 hover:bg-ink-100' })}
              >
                {user ? 'Go to dashboard' : 'Get started free'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#finder"
                className={buttonClasses({
                  variant: 'ghost',
                  size: 'lg',
                  className: 'text-white hover:bg-white/10',
                })}
              >
                <UploadCloud className="h-4 w-4" aria-hidden="true" /> Browse routes
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
