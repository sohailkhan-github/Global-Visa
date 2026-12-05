import { Link } from 'react-router-dom';
import { Compass, Home, Plane } from 'lucide-react';
import { buttonClasses } from '../components/ui/Button.jsx';

export default function NotFound() {
  return (
    <div className="container-page py-16 lg:py-24">
      <div className="mx-auto max-w-xl rounded-3xl border border-ink-100 bg-white p-8 text-center shadow-soft sm:p-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <Plane className="h-7 w-7 -rotate-45" aria-hidden="true" />
        </span>
        <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-700">
          404 — Off the map
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900">
          This page has flown away
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-500">
          The page you are looking for does not exist, has moved, or is no longer available.
          Let’s get you back on route.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Link to="/" className={buttonClasses({ variant: 'primary', size: 'md' })}>
            <Home className="h-4 w-4" aria-hidden="true" /> Back to home
          </Link>
          <Link to="/#finder" className={buttonClasses({ variant: 'outline', size: 'md' })}>
            <Compass className="h-4 w-4" aria-hidden="true" /> Explore visas
          </Link>
        </div>
      </div>
    </div>
  );
}
