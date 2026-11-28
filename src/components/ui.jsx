import { cn } from '../lib/cn';
const buttonVariants = {
    primary: 'border-ink bg-ink text-paper hover:brightness-110 active:brightness-90',
    secondary: 'border-[1.5px] border-ink bg-paper text-ink hover:bg-desk active:bg-line',
    ghost: 'border-transparent bg-transparent text-ink hover:bg-line active:bg-line',
    danger: 'border-danger bg-danger text-paper hover:brightness-110 active:brightness-90',
};
export function Button({ variant = 'primary', className, type = 'button', loading = false, disabled = false, icon, children, ...props }) {
    const isDisabled = Boolean(disabled || loading);
    return (<button
      type={type}
      className={cn(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px disabled:pointer-events-none disabled:cursor-not-allowed disabled:translate-y-0 disabled:border-line disabled:bg-desk disabled:text-muted disabled:opacity-100',
        buttonVariants[variant] ?? buttonVariants.primary,
        className,
        'text-base',
      )}
      aria-busy={loading || undefined}
      disabled={isDisabled}
      {...props}
    >
      {loading ? <span className="button-spinner" aria-hidden="true"/> : icon}
      {children}
    </button>);
}
export function Field({ label, hint, children, id, }) {
    return (<label htmlFor={id} className="mt-4 block">
      <span className="kicker">{label}</span>
      <div className="mt-2">{children}</div>
      {hint ? <span className="mt-1 block text-sm text-muted">{hint}</span> : null}
    </label>);
}
const controlClass = 'min-h-12 w-full rounded-xl border border-line bg-transparent px-3 text-base disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';
export function TextInput({ className, ...props }) {
    return <input className={cn(controlClass, className)} {...props}/>;
}
export function SelectInput({ className, ...props }) {
    return <select className={cn(controlClass, className)} {...props}/>;
}
export function Tick({ on }) {
    return (<span data-on={on ? 'true' : 'false'} className="tick grid h-6 w-6 shrink-0 place-items-center border border-ink" aria-hidden="true">
      <span className={cn('tick-box h-3.5 w-3.5', on ? 'bg-stamp' : 'bg-transparent')}/>
    </span>);
}
const badgeVariants = {
    neutral: 'border-line bg-desk text-ink',
    success: 'border-good bg-good-soft text-good-ink',
    warning: 'border-stamp bg-stamp text-stamp-ink',
    danger: 'border-danger bg-danger text-paper',
};
export function Badge({ variant = 'neutral', className, children, ...props }) {
    return (
      <span
        className={cn('inline-flex min-h-7 items-center rounded-full border px-3 py-1 text-xs font-semibold', badgeVariants[variant] ?? badgeVariants.neutral, className)}
        {...props}
      >
        {children}
      </span>
    );
}
export function Notice({ message, onClose }) {
    return (<div role="alert" className="flex items-start justify-between gap-3 border border-line px-3 py-2 text-sm">
      <p>{message}</p>
      <Button variant="ghost" className="min-h-12 shrink-0 px-2" onClick={onClose}>
        Fermer
      </Button>
    </div>);
}
export function SkeletonBlock({ className }) {
    return <div className={cn('skeleton', className)}/>;
}
