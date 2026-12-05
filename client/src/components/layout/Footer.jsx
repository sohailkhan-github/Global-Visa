import { Link } from 'react-router-dom';
import { Globe2, Plane } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-ink-100 bg-white">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-white">
              <Plane className="h-5 w-5 -rotate-45" aria-hidden="true" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink-900">VisaFlow</span>
          </Link>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-500">
            One place to discover visa requirements, complete a policy-driven application and
            follow every step of the review process.
          </p>
          <p className="mt-4 flex items-center gap-1.5 text-xs font-medium text-ink-400">
            <Globe2 className="h-4 w-4" aria-hidden="true" /> Built for destinations worldwide
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ink-400">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/#finder" className="link-muted">Find a visa</Link></li>
            <li><Link to="/#destinations" className="link-muted">Popular destinations</Link></li>
            <li><Link to="/#how-it-works" className="link-muted">How it works</Link></li>
            <li><Link to="/register" className="link-muted">Create an account</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ink-400">Resources</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/pages/about-us" className="link-muted">About VisaFlow</Link></li>
            <li><Link to="/pages/travel-guide" className="link-muted">Travel guide</Link></li>
            <li><Link to="/pages/faq" className="link-muted">FAQ</Link></li>
            <li><Link to="/login" className="link-muted">Applicant sign in</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ink-400">Account</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/login" className="link-muted">Agent / admin sign in</Link></li>
            <li><Link to="/dashboard" className="link-muted">Track an application</Link></li>
            <li><Link to="/profile" className="link-muted">Update citizenship</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ink-100">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-ink-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} VisaFlow. Demonstration project — not a government service.</p>
          <p>Visa rules change. Always confirm requirements with the official authority.</p>
        </div>
      </div>
    </footer>
  );
}
