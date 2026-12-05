import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCog,
  UserPlus,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Card } from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { formatDateTime, initials } from '../../lib/format.js';

const ROLE_TONES = {
  admin: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200',
  agent: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
  applicant: 'bg-ink-100 text-ink-600 ring-1 ring-inset ring-ink-200',
};

const EMPTY_CREATE = {
  email: '',
  password: '',
  fullName: '',
  phone: '',
  role: 'agent',
  permissions: {},
};

function PermissionPicker({ catalog, value, onChange }) {
  return (
    <div className="space-y-4">
      {catalog.map((group) => (
        <div key={group.group}>
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">
            {group.group}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {group.permissions.map((permission) => (
              <label
                key={permission.key}
                className="flex items-start gap-2 rounded-lg border border-ink-100 px-3 py-2 text-xs text-ink-700"
              >
                <input
                  type="checkbox"
                  checked={Boolean(value[permission.key])}
                  onChange={(event) =>
                    onChange({ ...value, [permission.key]: event.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-700"
                />
                <span>
                  <span className="block font-semibold">{permission.label}</span>
                  <span className="font-mono text-[10px] text-ink-400">{permission.key}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminUsers() {
  const { user, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('users.manage');

  const [accounts, setAccounts] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ search: '', role: '', status: 'all' });
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.role) params.set('role', filters.role);
      if (filters.status) params.set('status', filters.status);
      const [accountResult, catalogResult] = await Promise.all([
        api.get(`/admin/accounts?${params.toString()}`),
        api.get('/admin/accounts/permissions'),
      ]);
      setAccounts(accountResult.accounts ?? []);
      setCatalog(catalogResult.catalog ?? []);
    } catch (err) {
      setError(err.message || 'Could not load accounts.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPermissions = useMemo(
    () => catalog.reduce((sum, group) => sum + group.permissions.length, 0),
    [catalog],
  );

  function openEdit(account) {
    setEditing(account);
    setFormError('');
    setEditForm({
      fullName: account.fullName,
      phone: account.phone ?? '',
      role: account.role,
      isActive: account.isActive,
      password: '',
      permissions: { ...(account.permissions ?? {}) },
    });
  }

  async function saveEdit(event) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        fullName: editForm.fullName,
        phone: editForm.phone || null,
        role: editForm.role,
        isActive: editForm.isActive,
        permissions: editForm.permissions,
      };
      if (editForm.password) payload.password = editForm.password;
      await api.patch(`/admin/accounts/${editing.id}`, payload);
      toast.success('Account updated.');
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(err.message || 'Could not update the account.');
    } finally {
      setSaving(false);
    }
  }

  async function saveCreate(event) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await api.post('/admin/accounts', {
        ...createForm,
        phone: createForm.phone || undefined,
      });
      toast.success('Account created.');
      setCreating(false);
      setCreateForm(EMPTY_CREATE);
      await load();
    } catch (err) {
      setFormError(err.message || 'Could not create the account.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Users & permissions"
        description="Manage staff accounts and grant granular access to content, workflow, reports and settings."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={load} loading={loading}>
              {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
            </Button>
            {canManage && (
              <Button onClick={() => { setFormError(''); setCreating(true); }}>
                <UserPlus className="h-4 w-4" aria-hidden="true" /> New staff account
              </Button>
            )}
          </>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Accounts</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{accounts.length}</p>
          <p className="text-[11px] text-ink-400">matching the current filters</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Staff</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-700">
            {accounts.filter((account) => account.role !== 'applicant').length}
          </p>
          <p className="text-[11px] text-ink-400">agents and administrators</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Permissions</p>
          <p className="mt-1 text-2xl font-extrabold text-violet-700">{totalPermissions}</p>
          <p className="text-[11px] text-ink-400">granular keys available</p>
        </div>
      </div>

      <Card className="mt-5">
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-3 sm:p-5">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Search
            </span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filters.search}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, search: event.target.value }))
                }
                placeholder="Name or email"
                className="field-input pl-10"
              />
            </div>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Role
            </span>
            <select
              value={filters.role}
              onChange={(event) =>
                setFilters((current) => ({ ...current, role: event.target.value }))
              }
              className="field-input"
            >
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="agent">Agent</option>
              <option value="applicant">Applicant</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Status
            </span>
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({ ...current, status: event.target.value }))
              }
              className="field-input"
            >
              <option value="all">All accounts</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </label>
        </div>

        {loading ? (
          <PageLoader label="Loading accounts…" />
        ) : error ? (
          <div className="p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={load}>
                Try again
              </Button>
            </div>
          </div>
        ) : accounts.length === 0 ? (
          <EmptyState
            icon={UserCog}
            title="No accounts found"
            description="Try another role or search term."
          />
        ) : (
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Account</th>
                  <th className="px-3 py-2.5 font-semibold">Role</th>
                  <th className="px-3 py-2.5 font-semibold">Permissions</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Last sign-in</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {accounts.map((account) => {
                  const permissionCount = Object.values(account.permissions ?? {}).filter(Boolean)
                    .length;
                  return (
                    <tr key={account.id} className="transition hover:bg-ink-50/70">
                      <td className="px-5 py-3 sm:px-6">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-[11px] font-bold text-brand-700">
                            {initials(account.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink-900">
                              {account.fullName}
                              {account.id === user?.id && (
                                <span className="ml-1.5 text-[10px] font-bold uppercase text-brand-600">
                                  you
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-ink-400">{account.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={ROLE_TONES[account.role]}>{account.role}</Badge>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-600">
                        {account.role === 'admin' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-violet-700">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Full access
                          </span>
                        ) : (
                          `${permissionCount} granted`
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={account.isActive ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200' : 'bg-ink-100 text-ink-500 ring-1 ring-inset ring-ink-200'}>
                          {account.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-500">
                        {account.lastLoginAt ? formatDateTime(account.lastLoginAt) : 'Never'}
                      </td>
                      <td className="px-5 py-3 text-right sm:px-6">
                        {canManage && (
                          <Button variant="ghost" size="sm" onClick={() => openEdit(account)}>
                            <UserCog className="h-3.5 w-3.5" aria-hidden="true" /> Manage
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(editing)}
        title={editing ? `Manage ${editing.fullName}` : 'Manage account'}
        description="Administrators always have full access. Agents only receive the permissions enabled here."
        onClose={() => setEditing(null)}
        className="max-w-2xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-account-form" loading={saving}>
              Save account
            </Button>
          </>
        }
      >
        {editForm && (
          <form id="edit-account-form" onSubmit={saveEdit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                  Full name
                </span>
                <input
                  value={editForm.fullName}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, fullName: event.target.value }))
                  }
                  required
                  className="field-input"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                  Phone
                </span>
                <input
                  value={editForm.phone}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, phone: event.target.value }))
                  }
                  className="field-input"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                  Role
                </span>
                <select
                  value={editForm.role}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, role: event.target.value }))
                  }
                  className="field-input"
                >
                  <option value="admin">Admin</option>
                  <option value="agent">Agent</option>
                  <option value="applicant">Applicant</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                  New password (optional)
                </span>
                <input
                  type="password"
                  value={editForm.password}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, password: event.target.value }))
                  }
                  placeholder="Leave blank to keep current"
                  className="field-input"
                  autoComplete="new-password"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
              <input
                type="checkbox"
                checked={editForm.isActive}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, isActive: event.target.checked }))
                }
                className="h-4 w-4 rounded border-ink-300 text-brand-700"
              />
              Account is active
            </label>

            {editForm.role === 'agent' ? (
              <div className="rounded-xl border border-ink-100 p-3">
                <p className="mb-3 flex items-center gap-1.5 text-xs font-bold text-ink-700">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Granular permissions
                </p>
                <PermissionPicker
                  catalog={catalog}
                  value={editForm.permissions}
                  onChange={(permissions) =>
                    setEditForm((current) => ({ ...current, permissions }))
                  }
                />
              </div>
            ) : (
              <p className="rounded-xl bg-violet-50 p-3 text-xs text-violet-700">
                {editForm.role === 'admin'
                  ? 'Administrators automatically pass every permission check.'
                  : 'Applicants only see their own applications and profile.'}
              </p>
            )}

            {formError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                {formError}
              </p>
            )}
          </form>
        )}
      </Modal>

      <Modal
        open={creating}
        title="New staff account"
        description="Create an agent or administrator account and choose their permissions."
        onClose={() => setCreating(false)}
        className="max-w-2xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-account-form" loading={saving}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Create account
            </Button>
          </>
        }
      >
        <form id="create-account-form" onSubmit={saveCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                Full name
              </span>
              <input
                value={createForm.fullName}
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, fullName: event.target.value }))
                }
                required
                className="field-input"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                Email
              </span>
              <input
                type="email"
                value={createForm.email}
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, email: event.target.value }))
                }
                required
                className="field-input"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                Temporary password
              </span>
              <input
                type="password"
                value={createForm.password}
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, password: event.target.value }))
                }
                required
                className="field-input"
                autoComplete="new-password"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                Phone
              </span>
              <input
                value={createForm.phone}
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, phone: event.target.value }))
                }
                className="field-input"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                Role
              </span>
              <select
                value={createForm.role}
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, role: event.target.value }))
                }
                className="field-input"
              >
                <option value="agent">Agent</option>
                <option value="admin">Admin</option>
              </select>
            </label>
          </div>

          {createForm.role === 'agent' && (
            <div className="rounded-xl border border-ink-100 p-3">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-bold text-ink-700">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Granular permissions
              </p>
              <PermissionPicker
                catalog={catalog}
                value={createForm.permissions}
                onChange={(permissions) =>
                  setCreateForm((current) => ({ ...current, permissions }))
                }
              />
            </div>
          )}

          {formError && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {formError}
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
}
