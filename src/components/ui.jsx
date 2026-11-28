import { cn } from '../lib/cn';
import { IconMoon, IconSun } from './Icons';
import { useTheme } from '../theme';
const buttonVariants = {
    primary: 'bg-ink text-paper',
    stamp: 'bg-stamp text-stamp-ink',
    quiet: 'bg-transparent text-ink',
    danger: 'bg-transparent text-danger',
};
export function Button({ variant = 'primary', className, type = 'button', ...props }) {
    return (<button type={type} className={cn('inline-flex min-h-11 items-center justify-center px-4 text-base font-semibold disabled:opacity-40', buttonVariants[variant], className)} {...props}/>);
}
export function Field({ label, hint, children, id, }) {
    return (<label htmlFor={id} className="mt-4 block">
      <span className="kicker">{label}</span>
      <div className="mt-2">{children}</div>
      {hint ? <span className="mt-1 block text-sm text-muted">{hint}</span> : null}
    </label>);
}
const controlClass = 'min-h-11 w-full border border-line bg-transparent px-3 text-base';
export function TextInput({ className, ...props }) {
    return <input className={cn(controlClass, className)} {...props}/>;
}
export function SelectInput({ className, ...props }) {
    return <select className={cn(controlClass, className)} {...props}/>;
}
export function ThemeToggle() {
    const { theme, choose } = useTheme();
    const dark = theme === 'dark';
    return (<button type="button" className="grid h-11 w-11 place-items-center" aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'} onClick={() => choose(dark ? 'light' : 'dark')}>
      {dark ? <IconSun /> : <IconMoon />}
    </button>);
}
export function Switch({ checked, onChange, label, }) {
    return (<button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left">
      <span>{label}</span>
      <span className={cn('relative h-6 w-11 shrink-0 border', checked ? 'border-stamp bg-stamp' : 'border-ink')}>
        <span className={cn('absolute top-0.5 h-4 w-4', checked ? 'right-0.5 bg-stamp-ink' : 'left-0.5 bg-ink')}/>
      </span>
    </button>);
}
export function Tick({ on }) {
    return (<span data-on={on ? 'true' : 'false'} className="tick grid h-6 w-6 shrink-0 place-items-center border border-ink" aria-hidden="true">
      <span className={cn('tick-box h-3.5 w-3.5', on ? 'bg-stamp' : 'bg-transparent')}/>
    </span>);
}
export function Notice({ message, onClose }) {
    return (<div role="alert" className="flex items-start justify-between gap-3 border border-line px-3 py-2 text-sm">
      <p>{message}</p>
      <button type="button" className="min-h-11 shrink-0 px-2 font-semibold" onClick={onClose}>
        Fermer
      </button>
    </div>);
}
export function SkeletonBlock({ className }) {
    return <div className={cn('skeleton', className)}/>;
}
