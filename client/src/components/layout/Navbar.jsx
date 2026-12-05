import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  Plane,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../lib/cn.js';
import { initials } from '../../lib/format.js';
import { buttonClasses } from '../ui/Button.jsx';

const publicLinks = [
  { label: 'Explore visas', to: '/#finder' },
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'For agents', to: '/login' },
];

export default function Navbar() {
  const { user, loading, logout, isStaff } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-50 border-b border-ink-100/80 bg-white/85 backdrop-blur-xl">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5" aria-label="VisaFlow home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-sm">
            <Plane className="h-5 w-5 -rotate-45" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-extrabold tracking-tight text-ink-900">VisaFlow</span>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-700">
              Visas, simplified
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {publicLinks.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-600 transition hover:bg-ink-50 hover:text-ink-900"
            >
              {link.label}
            </Link>
          ))}
          {isStaff && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition',
                  isActive ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
                )
              }
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Admin console
            </NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-xl bg-ink-100" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-xl border border-ink-100 bg-white px-2.5 py-1.5 text-left shadow-sm transition hover:border-ink-200"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-800">
                  {initials(user.fullName)}
                </span>
                <span className="max-w-[9rem] truncate text-sm font-semibold text-ink-800">
                  {user.fullName.split(' ')[0]}
                </span>
                <ChevronDown className={cn('h-4 w-4 text-ink-400 transition', menuOpen && 'rotate-180')} />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-ink-100 bg-white p-1.5 shadow-soft"
                >
                  <div className="border-b border-ink-100 px-3 py-2.5">
                    <p className="truncate text-sm font-bold text-ink-900">{user.fullName}</p>
                    <p className="truncate text-xs text-ink-400">{user.email}</p>
                    <span className="mt-2 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">
                      {user.role}
                    </span>
                  </div>
                  <Link
                    to="/dashboard"
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
                    role="menuitem"
                  >
                    <LayoutDashboard className="h-4 w-4 text-ink-400" /> My applications
                  </Link>
                  <Link
                    to="/profile"
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
                    role="menuitem"
                  >
                    <User className="h-4 w-4 text-ink-400" /> Profile
                  </Link>
                  {isStaff && (
                    <Link
                      to="/admin"
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
                      role="menuitem"
                    >
                      <ShieldCheck className="h-4 w-4 text-ink-400" /> Admin console
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                    role="menuitem"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
                Log in
              </Link>
              <Link to="/register" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-ink-600 transition hover:bg-ink-100 md:hidden"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-ink-100 bg-white px-4 pb-5 pt-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {publicLinks.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-700 hover:bg-ink-50"
              >
                {link.label}
              </Link>
            ))}
            {isStaff && (
              <Link to="/admin" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                Admin console
              </Link>
            )}
          </nav>
          <div className="mt-4 border-t border-ink-100 pt-4">
            {user ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 px-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-800">
                    {initials(user.fullName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink-900">{user.fullName}</p>
                    <p className="truncate text-xs text-ink-400">{user.email}</p>
                  </div>
                </div>
                <Link to="/dashboard" className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50">
                  My applications
                </Link>
                <Link to="/profile" className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50">
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
                  Log in
                </Link>
                <Link to="/register" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                  Get started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
