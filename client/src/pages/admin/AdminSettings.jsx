import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Globe2,
  RefreshCw,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';

const LOCALES = ['en', 'fr', 'es', 'ar', 'de', 'pt', 'it', 'nl', 'zh', 'ja'];

const GROUPS = [
  {
    key: 'general',
    title: 'General',
    description: 'Portal identity, support contact and locale defaults.',
    icon: Globe2,
  },
  {
    key: 'content',
    title: 'Content workflow',
    description: 'Control whether content must be approved before publication.',
    icon: SettingsIcon,
  },
  {
    key: 'notifications',
    title: 'Notifications',
    description: 'Default email notification behaviour for staff.',
    icon: Bell,
  },
  {
    key: 'security',
    title: 'Security',
    description: 'Session and sign-in limits for staff accounts.',
    icon: ShieldCheck,
  },
  {
    key: 'fees',
    title: 'Fees',
    description: 'Default service fee and currency used for new policies.',
    icon: Wallet,
  },
];

export default function AdminSettings() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('settings.manage');

  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState('');
  const [draft, setDraft] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/admin/settings');
      setSettings(result.settings);
      setDraft(
        Object.fromEntries(
          Object.entries(result.settings).map(([key, value]) => [
            key,
            {
              ...value,
              enabledLocales: Array.isArray(value.enabledLocales)
                ? value.enabledLocales.join(', ')
                : value.enabledLocales,
            },
          ]),
        ),
      );
    } catch (err) {
      setError(err.message || 'Could not load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function update(group, key, value) {
    setDraft((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
  }

  async function save(group) {
    setSaving(group);
    try {
      const value = { ...draft[group] };
      if (group === 'general') {
        value.enabledLocales = String(value.enabledLocales || '')
          .split(',')
          .map((locale) => locale.trim())
          .filter(Boolean);
      }
      if (group === 'fees') {
        value.serviceFeeCents = Math.round(Number(value.serviceFeeCents) || 0);
      }
      if (group === 'security') {
        value.sessionHours = Number(value.sessionHours);
        value.maxLoginAttempts = Number(value.maxLoginAttempts);
      }
      const result = await api.patch(`/admin/settings/${group}`, { value });
      setSettings((current) => ({ ...current, [group]: result.setting.value }));
      toast.success('Settings saved.');
    } catch (err) {
      toast.error(err.message || 'Could not save settings.');
    } finally {
      setSaving('');
    }
  }

  if (loading) return <PageLoader label="Loading settings…" />;

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        <p>{error}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="System settings"
        description="Portal configuration for identity, content workflow, notifications, security and fees."
        actions={
          <Button variant="ghost" size="sm" onClick={load} loading={loading}>
            {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
          </Button>
        }
      />

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        {GROUPS.map((group) => {
          const Icon = group.icon;
          const value = draft[group.key] ?? {};
          return (
            <Card key={group.key}>
              <CardHeader
                title={group.title}
                description={group.description}
                action={
                  canManage ? (
                    <Button
                      variant="outline"
                      size="sm"
                      loading={saving === group.key}
                      onClick={() => save(group.key)}
                    >
                      {saving !== group.key && (
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Save
                    </Button>
                  ) : (
                    <Icon className="h-4 w-4 text-ink-300" aria-hidden="true" />
                  )
                }
              />
              <CardBody className="space-y-4">
                {group.key === 'general' && (
                  <>
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                        Site name
                      </span>
                      <input
                        value={value.siteName ?? ''}
                        onChange={(event) => update(group.key, 'siteName', event.target.value)}
                        disabled={!canManage}
                        className="field-input"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                        Support email
                      </span>
                      <input
                        type="email"
                        value={value.supportEmail ?? ''}
                        onChange={(event) => update(group.key, 'supportEmail', event.target.value)}
                        disabled={!canManage}
                        className="field-input"
                      />
                    </label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                          Default locale
                        </span>
                        <select
                          value={value.defaultLocale ?? 'en'}
                          onChange={(event) => update(group.key, 'defaultLocale', event.target.value)}
                          disabled={!canManage}
                          className="field-input"
                        >
                          {LOCALES.map((locale) => (
                            <option key={locale} value={locale}>
                              {locale}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                          Enabled locales
                        </span>
                        <input
                          value={value.enabledLocales ?? ''}
                          onChange={(event) => update(group.key, 'enabledLocales', event.target.value)}
                          disabled={!canManage}
                          className="field-input"
                          placeholder="en, fr, es"
                        />
                      </label>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
                      <input
                        type="checkbox"
                        checked={Boolean(value.maintenanceMode)}
                        onChange={(event) =>
                          update(group.key, 'maintenanceMode', event.target.checked)
                        }
                        disabled={!canManage}
                        className="h-4 w-4 rounded border-ink-300 text-brand-700"
                      />
                      Maintenance mode
                    </label>
                  </>
                )}

                {group.key === 'content' && (
                  <>
                    <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
                      <input
                        type="checkbox"
                        checked={Boolean(value.requireApproval)}
                        onChange={(event) =>
                          update(group.key, 'requireApproval', event.target.checked)
                        }
                        disabled={!canManage}
                        className="h-4 w-4 rounded border-ink-300 text-brand-700"
                      />
                      Require approval before content can be published
                    </label>
                    <p className="rounded-xl bg-ink-50 p-3 text-xs text-ink-500">
                      When enabled, editors submit content for review and only users with the
                      <span className="mx-1 font-mono text-[10px]">content.approve</span>
                      permission can approve it. Publishing and scheduling require
                      <span className="mx-1 font-mono text-[10px]">content.publish</span>.
                    </p>
                  </>
                )}

                {group.key === 'notifications' && (
                  <>
                    <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
                      <input
                        type="checkbox"
                        checked={Boolean(value.statusChanges)}
                        onChange={(event) =>
                          update(group.key, 'statusChanges', event.target.checked)
                        }
                        disabled={!canManage}
                        className="h-4 w-4 rounded border-ink-300 text-brand-700"
                      />
                      Email applicants on every status change
                    </label>
                    <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
                      <input
                        type="checkbox"
                        checked={Boolean(value.dailyDigest)}
                        onChange={(event) => update(group.key, 'dailyDigest', event.target.checked)}
                        disabled={!canManage}
                        className="h-4 w-4 rounded border-ink-300 text-brand-700"
                      />
                      Send a daily operations digest to administrators
                    </label>
                    <p className="rounded-xl bg-ink-50 p-3 text-xs text-ink-500">
                      Delivery uses the configured email transport. View the outbox under
                      Notifications.
                    </p>
                  </>
                )}

                {group.key === 'security' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                        Session length (hours)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="168"
                        value={value.sessionHours ?? 12}
                        onChange={(event) => update(group.key, 'sessionHours', event.target.value)}
                        disabled={!canManage}
                        className="field-input"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                        Max sign-in attempts
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={value.maxLoginAttempts ?? 10}
                        onChange={(event) =>
                          update(group.key, 'maxLoginAttempts', event.target.value)
                        }
                        disabled={!canManage}
                        className="field-input"
                      />
                    </label>
                  </div>
                )}

                {group.key === 'fees' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                        Default service fee (cents)
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={value.serviceFeeCents ?? 0}
                        onChange={(event) =>
                          update(group.key, 'serviceFeeCents', event.target.value)
                        }
                        disabled={!canManage}
                        className="field-input"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                        Default currency
                      </span>
                      <input
                        value={value.currency ?? 'USD'}
                        onChange={(event) =>
                          update(group.key, 'currency', event.target.value.toUpperCase())
                        }
                        disabled={!canManage}
                        maxLength={3}
                        className="field-input"
                      />
                    </label>
                  </div>
                )}
              </CardBody>
            </Card>
          );
        })}
      </div>

      {!canManage && (
        <p className="mt-4 text-xs text-ink-500">
          You have read-only access to settings. Ask an administrator for the
          <span className="mx-1 font-mono text-[10px]">settings.manage</span> permission.
        </p>
      )}

      {settings && (
        <p className="mt-4 text-[11px] text-ink-400">
          Settings are stored in the database and applied immediately across the portal.
        </p>
      )}
    </div>
  );
}
