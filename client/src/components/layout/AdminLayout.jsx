import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  ClipboardList,
  FileText,
  FolderKanban,
  GitBranch,
  Globe2,
  Languages,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Plane,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../lib/cn.js';
import { initials } from '../../lib/format.js';

const NAV_GROUPS = [
  {
    label: 'Operations',
    links: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/applications', label: 'Applications', icon: FolderKanban },
    ],
  },
  {
    label: 'Catalogue',
    links: [
      {
        to: '/admin/policies',
        label: 'Visa policies',
        icon: SlidersHorizontal,
        adminOnly: true,
      },
      {
        to: '/admin/categories',
        label: 'Visa categories',
        icon: Layers,
        adminOnly: true,
      },
      {
        to: '/admin/requirements',
        label: 'Requirements & documents',
        icon: ClipboardList,
        adminOnly: true,
      },
      { to: '/admin/fees', label: 'Fees & pricing', icon: Wallet, adminOnly: true },
      { to: '/admin/countries', label: 'Countries', icon: Globe2, adminOnly: true },
    ],
  },
  {
    label: 'Content',
    links: [
      {
        to: '/admin/content',
        label: 'Content management',
        icon: FileText,
        permissions: ['content.edit', 'content.approve', 'content.publish', 'content.translate'],
      },
      {
        to: '/admin/translations',
        label: 'Translations',
        icon: Languages,
        permissions: ['content.edit', 'content.translate'],
      },
    ],
  },
  {
    label: 'Workflow',
    links: [
      {
        to: '/admin/workflow',
        label: 'Workflow builder',
        icon: GitBranch,
        permissions: ['workflow.manage'],
      },
      {
        to: '/admin/notifications',
        label: 'Notifications',
        icon: Bell,
        permissions: ['notifications.manage'],
      },
      {
        to: '/admin/reports',
        label: 'Reports & analytics',
        icon: BarChart3,
        permissions: ['reports.view'],
      },
    ],
  },
  {
    label: 'Administration',
    links: [
      {
        to: '/admin/users',
        label: 'Users & permissions',
        icon: UserCog,
        permissions: ['users.manage'],
      },
      {
        to: '/admin/settings',
        label: 'System settings',
        icon: Settings,
        permissions: ['settings.manage'],
      },
    ],
  },
];

export default function AdminLayout() {
  const { user, isAdmin, hasPermission, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
  }, [navigate]);

  function canSee(link) {
    if (link.adminOnly) return isAdmin;
    if (link.permissions?.length) {
      return isAdmin || link.permissions.some((permission) => hasPermission(permission));
    }
    return true;
  }

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    links: group.links.filter(canSee),
  })).filter((group) => group.links.length > 0);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white">
          <Plane className="h-5 w-5 -rotate-45" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-extrabold tracking-tight text-white">VisaFlow</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-300">Admin console</p>
        </div>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label="Admin navigation">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.links.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                        isActive
                          ? 'bg-white/10 text-white ring-1 ring-inset ring-white/10'
                          : 'text-ink-300 hover:bg-white/5 hover:text-white',
                      )
                    }
                  >
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    {link.label}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-2 rounded-xl px-2 py-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/20 text-xs font-bold text-brand-200">
            {initials(user?.fullName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{user?.fullName}</p>
            <p className="truncate text-[10px] uppercase tracking-wide text-ink-400">{user?.role}</p>
          </div>
          <ShieldCheck className="h-4 w-4 text-brand-300" aria-hidden="true" />
        </div>
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-ink-300 transition hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to website
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-ink-300 transition hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-ink-900 lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/60" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="relative h-full w-72 bg-ink-900 shadow-soft">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-ink-300 hover:bg-white/10 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ink-100 bg-white/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-ink-600 hover:bg-ink-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-400">VisaFlow</p>
              <p className="text-sm font-bold text-ink-900">Operations dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 sm:inline-flex">
              {user?.role === 'admin' ? 'Administrator' : 'Visa agent'}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-900 text-xs font-bold text-white">
              {initials(user?.fullName)}
            </span>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
