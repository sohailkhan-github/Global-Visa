import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  GitBranch,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';

export default function AdminWorkflow() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('workflow.manage');

  const [stages, setStages] = useState([]);
  const [transitions, setTransitions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingStage, setSavingStage] = useState('');
  const [draft, setDraft] = useState({});
  const [newTransition, setNewTransition] = useState({
    fromStatus: '',
    toStatus: '',
    staffAllowed: true,
  });
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/admin/workflow');
      setStages(result.stages ?? []);
      setTransitions(result.transitions ?? []);
      setDraft(
        Object.fromEntries(
          (result.stages ?? []).map((stage) => [
            stage.status,
            {
              label: stage.label,
              description: stage.description ?? '',
              sortOrder: stage.sortOrder,
              isTerminal: stage.isTerminal,
              isActive: stage.isActive,
            },
          ]),
        ),
      );
    } catch (err) {
      setError(err.message || 'Could not load the workflow configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const byFrom = useMemo(() => {
    const map = new Map();
    for (const transition of transitions) {
      const list = map.get(transition.fromStatus) ?? [];
      list.push(transition);
      map.set(transition.fromStatus, list);
    }
    return map;
  }, [transitions]);

  function updateDraft(status, key, value) {
    setDraft((current) => ({
      ...current,
      [status]: { ...current[status], [key]: value },
    }));
  }

  async function saveStage(status) {
    setSavingStage(status);
    try {
      const value = draft[status];
      await api.patch(`/admin/workflow/stages/${status}`, {
        label: value.label,
        description: value.description || null,
        sortOrder: Number(value.sortOrder),
        isTerminal: value.isTerminal,
        isActive: value.isActive,
      });
      toast.success(`${value.label} updated.`);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not update the stage.');
    } finally {
      setSavingStage('');
    }
  }

  async function addTransition(event) {
    event.preventDefault();
    setAdding(true);
    try {
      await api.post('/admin/workflow/transitions', {
        fromStatus: newTransition.fromStatus,
        toStatus: newTransition.toStatus,
        staffAllowed: newTransition.staffAllowed,
      });
      toast.success('Transition saved.');
      setNewTransition({ fromStatus: '', toStatus: '', staffAllowed: true });
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not save the transition.');
    } finally {
      setAdding(false);
    }
  }

  async function removeTransition(transition) {
    try {
      await api.delete(
        `/admin/workflow/transitions/${transition.fromStatus}/${transition.toStatus}`,
      );
      toast.success('Transition removed.');
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not remove the transition.');
    }
  }

  if (loading) return <PageLoader label="Loading workflow…" />;

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Workflow builder"
        description="Configure application stages, labels and the transitions staff can perform during review."
        actions={
          <Button variant="ghost" size="sm" onClick={load} loading={loading}>
            {!loading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh
          </Button>
        }
      />

      {error && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      <Card className="mt-6">
        <CardHeader
          title="Stages"
          description="Labels and ordering are used across the admin console and applicant timeline."
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="px-5 py-2.5 font-semibold sm:px-6">Key</th>
                  <th className="px-3 py-2.5 font-semibold">Label</th>
                  <th className="px-3 py-2.5 font-semibold">Description</th>
                  <th className="px-3 py-2.5 font-semibold">Order</th>
                  <th className="px-3 py-2.5 font-semibold">Terminal</th>
                  <th className="px-3 py-2.5 font-semibold">Active</th>
                  <th className="px-5 py-2.5 text-right font-semibold sm:px-6">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {stages.map((stage) => {
                  const value = draft[stage.status] ?? stage;
                  return (
                    <tr key={stage.status} className="align-top">
                      <td className="px-5 py-3 sm:px-6">
                        <span className="rounded-md bg-ink-100 px-2 py-1 font-mono text-[11px] font-bold text-ink-700">
                          {stage.status}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          value={value.label}
                          onChange={(event) => updateDraft(stage.status, 'label', event.target.value)}
                          disabled={!canManage}
                          className="field-input py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          value={value.description ?? ''}
                          onChange={(event) =>
                            updateDraft(stage.status, 'description', event.target.value)
                          }
                          disabled={!canManage}
                          className="field-input py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          max="999"
                          value={value.sortOrder}
                          onChange={(event) =>
                            updateDraft(stage.status, 'sortOrder', event.target.value)
                          }
                          disabled={!canManage}
                          className="field-input w-20 py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={Boolean(value.isTerminal)}
                          onChange={(event) =>
                            updateDraft(stage.status, 'isTerminal', event.target.checked)
                          }
                          disabled={!canManage}
                          className="h-4 w-4 rounded border-ink-300 text-brand-700"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={Boolean(value.isActive)}
                          onChange={(event) =>
                            updateDraft(stage.status, 'isActive', event.target.checked)
                          }
                          disabled={!canManage}
                          className="h-4 w-4 rounded border-ink-300 text-brand-700"
                        />
                      </td>
                      <td className="px-5 py-3 text-right sm:px-6">
                        {canManage && (
                          <Button
                            variant="outline"
                            size="sm"
                            loading={savingStage === stage.status}
                            onClick={() => saveStage(stage.status)}
                          >
                            {savingStage !== stage.status && (
                              <Save className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Save
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      <Card className="mt-5">
        <CardHeader
          title="Transitions"
          description="Only staff-allowed transitions appear as actions in the review screen."
        />
        <CardBody>
          <div className="grid gap-3 lg:grid-cols-2">
            {stages.map((stage) => {
              const list = byFrom.get(stage.status) ?? [];
              return (
                <div key={stage.status} className="rounded-xl border border-ink-100 p-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-ink-800">
                    <GitBranch className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                    {stage.label}
                    <span className="font-mono text-[10px] font-normal text-ink-400">
                      {stage.status}
                    </span>
                  </p>
                  {list.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-400">No outgoing transitions.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {list.map((transition) => {
                        const target = stages.find((item) => item.status === transition.toStatus);
                        return (
                          <li
                            key={`${transition.fromStatus}-${transition.toStatus}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-ink-50 px-2.5 py-1.5"
                          >
                            <span className="inline-flex items-center gap-1.5 text-xs text-ink-700">
                              <ArrowRight className="h-3 w-3 text-ink-400" aria-hidden="true" />
                              {target?.label ?? transition.toStatus}
                              <span
                                className={cn(
                                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                                  transition.staffAllowed
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-ink-200 text-ink-600',
                                )}
                              >
                                {transition.staffAllowed ? 'staff' : 'applicant'}
                              </span>
                            </span>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => removeTransition(transition)}
                                className="rounded-md p-1 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
                                aria-label={`Remove transition to ${transition.toStatus}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {canManage && (
            <form
              onSubmit={addTransition}
              className="mt-5 grid gap-3 rounded-xl border border-dashed border-ink-200 p-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
            >
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                  From
                </span>
                <select
                  value={newTransition.fromStatus}
                  onChange={(event) =>
                    setNewTransition((current) => ({ ...current, fromStatus: event.target.value }))
                  }
                  required
                  className="field-input py-1.5 text-xs"
                >
                  <option value="">Select stage</option>
                  {stages.map((stage) => (
                    <option key={stage.status} value={stage.status}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-ink-400">
                  To
                </span>
                <select
                  value={newTransition.toStatus}
                  onChange={(event) =>
                    setNewTransition((current) => ({ ...current, toStatus: event.target.value }))
                  }
                  required
                  className="field-input py-1.5 text-xs"
                >
                  <option value="">Select stage</option>
                  {stages.map((stage) => (
                    <option key={stage.status} value={stage.status}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 pb-2 text-xs font-semibold text-ink-600">
                <input
                  type="checkbox"
                  checked={newTransition.staffAllowed}
                  onChange={(event) =>
                    setNewTransition((current) => ({
                      ...current,
                      staffAllowed: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-ink-300 text-brand-700"
                />
                Staff action
              </label>
              <Button type="submit" size="sm" loading={adding}>
                {!adding && <Plus className="h-3.5 w-3.5" aria-hidden="true" />} Add
              </Button>
            </form>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
