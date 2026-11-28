import { useEffect, useId, useRef, useState } from 'react';
import { errorMessage } from '../lib/errors';
import { cn } from '../lib/cn';
import { Button } from './ui';

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  disabledReason,
  loading = false,
  className,
}) {
  const id = useId();
  const inFlight = useRef(false);
  const [optimistic, setOptimistic] = useState(checked);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(null);
  const shown = optimistic ?? checked;
  const blocked = disabled || loading || pending;

  useEffect(() => {
    setOptimistic(checked);
  }, [checked]);

  async function change(next) {
    if (blocked || inFlight.current) return;
    const previous = shown;
    inFlight.current = true;
    setOptimistic(next);
    setPending(true);
    setFailure(null);
    try {
      const result = await onChange(next);
      if (result === false) throw new Error('La modification n’a pas été enregistrée.');
    } catch (cause) {
      setOptimistic(previous);
      setFailure({ value: next, message: switchErrorMessage(cause) });
    } finally {
      inFlight.current = false;
      setPending(false);
    }

    function switchErrorMessage(cause) {
      const message = errorMessage(cause);
      if (message !== 'L’opération a échoué. Réessayez dans un instant.') return message;
      return cause instanceof Error && cause.message ? cause.message : message;
    }
  }

  return (
    <div className={cn('w-full', className)}>
      <label
        htmlFor={id}
        className={cn(
          'flex min-h-12 w-full min-w-0 items-center justify-between gap-3 text-left',
          blocked ? 'cursor-not-allowed' : 'cursor-pointer',
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="kicker block text-ink">{label}</span>
          {description || (disabled && disabledReason) ? (
            <span className="mt-0.5 block text-sm text-muted">
              {description}
              {disabled && disabledReason ? ` ${disabledReason}` : ''}
            </span>
          ) : null}
        </span>
        <span className="flex flex-none items-center gap-2">
          <span className="text-xs font-semibold">{shown ? 'Activé' : 'Désactivé'}</span>
          <span className="relative block h-8 w-13 shrink-0">
            <input
              id={id}
              className="switch-control absolute inset-0 z-10 h-full w-full cursor-inherit opacity-0 disabled:cursor-not-allowed"
              type="checkbox"
              role="switch"
              checked={Boolean(shown)}
              aria-checked={Boolean(shown)}
              aria-describedby={description || (disabled && disabledReason) ? `${id}-description` : undefined}
              disabled={blocked}
              onChange={(event) => void change(event.currentTarget.checked)}
            />
            <span
              aria-hidden="true"
              className={cn(
                'switch-track absolute inset-0 rounded-full border',
                shown ? 'switch-track-on' : 'switch-track-off',
                blocked && 'opacity-60',
              )}
            >
              <span className={cn(
                'switch-mark absolute inset-y-0 flex items-center text-[10px] font-bold',
                shown ? 'left-1.5' : 'right-1.5',
              )}>{shown ? '✓' : '−'}</span>
              <span className={cn('switch-thumb absolute left-0.75 top-0.75 grid h-6.5 w-6.5 place-items-center rounded-full bg-white shadow-md', shown && 'switch-thumb-on')}>
                {pending || loading ? <span className="switch-spinner" aria-label="Enregistrement"/> : null}
              </span>
            </span>
          </span>
        </span>
      </label>
      {description || (disabled && disabledReason) ? (
        <span id={`${id}-description`} className="sr-only">
          {[description, disabled && disabledReason].filter(Boolean).join(' ')}
        </span>
      ) : null}
      {failure ? (
        <div className="mt-1 flex items-center justify-between gap-3 rounded-lg border border-danger px-3 py-2 text-sm text-danger" role="alert">
          <span>{failure.message}</span>
          <Button
            variant="ghost"
            className="min-h-12 shrink-0 px-3 text-danger"
            disabled={blocked}
            onClick={() => void change(failure.value)}
          >
            Réessayer
          </Button>
        </div>
      ) : null}
    </div>
  );
}
