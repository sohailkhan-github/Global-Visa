import { Check } from 'lucide-react';
import { cn } from '../lib/cn.js';

/**
 * Horizontal progress indicator for the application wizard.
 * Steps before `current` are complete; completed steps can be revisited.
 */
export default function StepIndicator({ steps, current = 0, onStepClick }) {
  return (
    <ol className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-0" aria-label="Progress">
      {steps.map((step, index) => {
        const complete = index < current;
        const active = index === current;
        const clickable = complete && onStepClick;

        return (
          <li key={step.key} className="flex flex-1 items-center gap-3">
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepClick(index)}
              className={cn(
                'flex min-w-0 items-center gap-3 rounded-xl px-1 py-1 text-left sm:px-2',
                clickable ? 'cursor-pointer hover:bg-ink-50' : 'cursor-default',
              )}
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition',
                  complete && 'bg-brand-600 text-white',
                  active && 'bg-brand-700 text-white ring-4 ring-brand-500/15',
                  !complete && !active && 'bg-ink-100 text-ink-400',
                )}
              >
                {complete ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    'block truncate text-sm font-bold',
                    active || complete ? 'text-ink-900' : 'text-ink-400',
                  )}
                >
                  {step.label}
                </span>
                {step.description && (
                  <span className="hidden truncate text-xs text-ink-400 md:block">
                    {step.description}
                  </span>
                )}
              </span>
            </button>
            {index < steps.length - 1 && (
              <span
                className={cn(
                  'hidden h-px flex-1 sm:block',
                  complete ? 'bg-brand-400' : 'bg-ink-200',
                )}
                aria-hidden="true"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
