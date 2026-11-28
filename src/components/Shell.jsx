import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { ExampleProvider } from '../tontine/ExampleProvider';
import { SupabaseTontineProvider } from '../tontine/SupabaseProvider';
import { useTontine } from '../tontine/context';
import { cn } from '../lib/cn';
import { IconAdmin, IconCalendar, IconMembers, IconWeek } from './Icons';
import { ToneContext, useSurfaceTone } from './shell-tone';
import { Button, Notice, SkeletonBlock, Switch, TextInput, ThemeToggle } from './ui';
import { PushPrompt } from './PushPrompt';
export function RemoteShell() {
    const { slug = '' } = useParams();
    return (<SupabaseTontineProvider slug={slug}>
      <TontineChrome />
    </SupabaseTontineProvider>);
}
export function ExampleShell() {
    return (<ExampleProvider>
      <TontineChrome />
    </ExampleProvider>);
}
function TontineChrome() {
    const model = useTontine();
    const [tone, setTone] = useState('paper');
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);
    useEffect(() => {
        if (model.tontine)
            document.title = `${model.tontine.name} · Cauris`;
        return () => {
            document.title = 'Cauris';
        };
    }, [model.tontine]);
    if (model.loading && !model.tontine)
        return <LoadingColumn />;
    if (model.missing) {
        return <StatusPage title="Introuvable" text="Ce lien ne correspond à aucune tontine."/>;
    }
    if (!model.tontine) {
        return (<StatusPage title="Indisponible" text={model.error ?? 'Réessayez dans un instant.'} action={<Button onClick={() => void model.reload()}>Réessayer</Button>}/>);
    }
    const showGate = !model.selfMemberId && !model.skipped && (!model.isAdmin || model.identityPrompt);
    return (<ToneContext.Provider value={{ tone, setTone }}>
      <div className={cn('surface mx-auto flex min-h-dvh max-w-lg flex-col', tone === 'good' ? 'bg-good-soft' : 'bg-paper')}>
        <a className="skip" href="#contenu">
          Aller au contenu
        </a>
        {model.offline ? (<p role="status" className="bg-ink px-4 py-2 text-sm text-paper">
            Hors ligne. Dernière version enregistrée sur cet appareil.
          </p>) : null}
        <header className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="min-w-0">
            <p className="kicker flex items-center gap-2">
              <Link to="/">Cauris</Link>
              <ConnectionDot />
            </p>
            <h1 className="truncate text-base font-semibold">{model.tontine.name}</h1>
          </div>
          <ThemeToggle />
        </header>
        {model.example ? (<div className="mx-4 mt-3 border border-line px-3 py-2">
            <p className="text-sm">Exemple local. Rien n’est envoyé.</p>
            <Switch checked={model.example.admin} label="Organisateur" onChange={model.example.setAdmin}/>
          </div>) : null}
        <PushPrompt />
        {model.notice && !showGate ? (<div className="px-4 pt-3">
            <Notice message={model.notice} onClose={model.clearNotice}/>
          </div>) : null}
        <main id="contenu" className="flex-1 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          <Outlet />
        </main>
        <BottomNav />
        {showGate ? <NameGate /> : null}
      </div>
    </ToneContext.Provider>);
}
function ConnectionDot() {
    const { offline, realtime } = useTontine();
    const label = offline || realtime === 'off' ? 'Hors ligne' : realtime === 'live' ? 'Connexion en direct' : 'Reconnexion';
    const color = offline || realtime === 'off' ? 'bg-line' : realtime === 'live' ? 'bg-ink' : 'bg-stamp';
    return <span role="status" aria-label={label} title={label} className={cn('inline-block h-2 w-2', color)}/>;
}
function BottomNav() {
    const model = useTontine();
    const tone = useSurfaceTone();
    const tabs = [
        { to: `${model.path}/semaine`, label: 'Semaine', icon: IconWeek },
        { to: `${model.path}/calendrier`, label: 'Calendrier', icon: IconCalendar },
        { to: `${model.path}/membres`, label: 'Membres', icon: IconMembers },
    ];
    if (model.isAdmin)
        tabs.push({ to: `${model.path}/admin`, label: 'Admin', icon: IconAdmin });
    return (<nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30" aria-label="Sections">
      <div className={cn('pointer-events-auto mx-auto max-w-lg border-t border-line pb-[env(safe-area-inset-bottom)]', tone === 'good' ? 'bg-good-soft' : 'bg-paper')}>
        <div className="grid h-16" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tab) => (<NavLink key={tab.to} to={tab.to} className={({ isActive }) => cn('relative flex min-h-16 flex-col items-center justify-center gap-1 whitespace-nowrap text-[0.72rem] leading-none', isActive ? 'font-semibold text-ink' : 'text-muted')}>
              {({ isActive }) => (<>
                  <span className={cn('absolute inset-x-3 top-0 h-0.5', isActive ? 'bg-stamp' : 'bg-transparent')}/>
                  <tab.icon />
                  {tab.label}
                </>)}
            </NavLink>))}
        </div>
      </div>
    </nav>);
}
function NameGate() {
    const model = useTontine();
    const [mode, setMode] = useState(model.members.length > 0 ? 'select' : 'join');
    const [name, setName] = useState('');
    const [pending, setPending] = useState(false);
    useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previous;
        };
    }, []);
    async function submit(event) {
        event.preventDefault();
        setPending(true);
        try {
            await model.join(name);
        } finally {
            setPending(false);
        }
    }
    return (<div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1b1714]/45">
      <div role="dialog" aria-modal="true" aria-labelledby="join-title" className="w-full max-w-lg bg-paper px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <h2 id="join-title" className="num text-3xl leading-none">
          {mode === 'select' ? 'C’est qui ?' : 'Votre nom'}
        </h2>
        <p className="mt-3 text-sm text-muted">Le nom est mémorisé sur cet appareil. Pas de mot de passe.</p>
        {mode === 'select' ? (
          <>
            <div className="mt-4 max-h-[45dvh] overflow-auto">
              {model.members.map((member) => (
                <button key={member.id} type="button" className="ledger-line flex min-h-12 w-full items-center text-left" onClick={() => model.selectMember(member.id)}>
                  {member.name}
                </button>
              ))}
            </div>
            {model.tontine.join_open ? (
              <Button variant="quiet" className="mt-3 w-full" onClick={() => setMode('join')}>
                Mon nom n’est pas dans la liste
              </Button>
            ) : null}
          </>
        ) : (
          <form className="mt-4" onSubmit={(event) => void submit(event)}>
            <label htmlFor="member-name" className="kicker block">Nom dans la tontine</label>
            <TextInput id="member-name" className="mt-2" autoFocus autoComplete="name" maxLength={40} value={name} onChange={(event) => setName(event.target.value)}/>
            <Button type="submit" className="mt-4 w-full" disabled={pending || name.trim().length === 0}>
              {pending ? 'Entrée…' : 'M’inscrire'}
            </Button>
            {model.members.length > 0 ? (
              <Button variant="quiet" className="mt-1 w-full" onClick={() => setMode('select')}>Choisir un nom existant</Button>
            ) : null}
          </form>
        )}
        {model.notice ? <p role="alert" className="mt-3 text-sm text-danger">{model.notice}</p> : null}
        {!model.tontine.join_open && model.members.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Aucun membre n’est encore disponible. Demande à l’organisateur de t’ajouter.</p>
        ) : null}
        <Button variant="quiet" className="mt-2 w-full" onClick={model.skipJoin}>Consulter sans m’identifier</Button>
      </div>
    </div>);
}
export function LoadingColumn() {
    return (<div className="mx-auto min-h-dvh max-w-lg bg-paper px-4 pt-16" role="status" aria-label="Chargement de la tontine">
      <SkeletonBlock className="h-3 w-16"/>
      <SkeletonBlock className="mt-8 h-12 w-4/5"/>
      <SkeletonBlock className="mt-4 h-8 w-1/2"/>
      <SkeletonBlock className="mt-10 h-2 w-full"/>
      {Array.from({ length: 6 }, (_, index) => (<SkeletonBlock key={index} className="mt-3 h-12 w-full"/>))}
    </div>);
}
export function StatusPage({ title, text, action }) {
    return (<div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-paper px-4 pt-16">
      <p className="kicker">Cauris</p>
      <h1 className="num mt-4 text-4xl leading-none">{title}</h1>
      <p className="mt-4 text-muted">{text}</p>
      <div className="mt-6 flex gap-4">
        {action}
        <Link to="/" className="inline-flex min-h-11 items-center font-semibold">
          Accueil
        </Link>
      </div>
    </div>);
}
export function Frame({ children }) {
    return (<div className="mx-auto min-h-dvh max-w-lg bg-paper px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="mb-6 flex items-center justify-between">
        <Link to="/" className="kicker">
          Cauris
        </Link>
        <ThemeToggle />
      </div>
      {children}
    </div>);
}
