import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { Frame, LoadingColumn } from '../components/Shell';
import { Button, Field, TextInput } from '../components/ui';
import { errorMessage } from '../lib/errors';
import { supabaseConfigured } from '../lib/supabase';
import { SetupScreen } from './HomePage';
export function LoginPage() {
    const { user, ready, signIn, signUp } = useAuth();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [mode, setMode] = useState('in');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [info, setInfo] = useState(null);
    const [pending, setPending] = useState(false);
    const next = safeNext(params.get('next'));
    if (!supabaseConfigured)
        return <SetupScreen />;
    if (!ready)
        return <LoadingColumn />;
    if (user)
        return <Navigate to={next} replace/>;
    async function submit(event) {
        event.preventDefault();
        setError(null);
        setInfo(null);
        if (!email.includes('@') || email.trim().length < 5) {
            setError('Indiquez une adresse email valide.');
            return;
        }
        if (password.length < 8) {
            setError('Le mot de passe doit contenir au moins 8 caractères.');
            return;
        }
        setPending(true);
        const result = mode === 'in' ? await signIn(email, password) : await signUp(email, password);
        setPending(false);
        if (result === 'CONFIRM') {
            setInfo('Compte créé. S’il faut confirmer l’email, ouvrez le message puis revenez vous connecter.');
            setMode('in');
            return;
        }
        if (result) {
            setError(errorMessage({ message: result }));
            return;
        }
        navigate(next, { replace: true });
    }
    return (<Frame>
      <h1 className="num text-[2.5rem] leading-none">{mode === 'in' ? 'Connexion' : 'Créer un compte'}</h1>
      <p className="mt-3 text-sm text-muted">Réservé à la personne qui organise la tontine.</p>
      <form className="mt-6" onSubmit={(event) => void submit(event)}>
        <Field id="email" label="Email">
          <TextInput id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} required/>
        </Field>
        <Field id="password" label="Mot de passe" hint="8 caractères au minimum.">
          <TextInput id="password" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} required/>
        </Field>
        {error ? (<p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>) : null}
        {info ? (<p role="status" className="mt-4 text-sm">
            {info}
          </p>) : null}
        <Button type="submit" className="mt-5 w-full" disabled={pending}>
          {pending ? 'Patientez…' : mode === 'in' ? 'Se connecter' : 'Créer le compte'}
        </Button>
      </form>
      <button type="button" className="mt-4 min-h-11 text-sm font-semibold" onClick={() => {
            setMode(mode === 'in' ? 'up' : 'in');
            setError(null);
            setInfo(null);
        }}>
        {mode === 'in' ? 'Créer un compte organisateur' : 'J’ai déjà un compte'}
      </button>
      <p className="mt-6">
        <Link to="/" className="text-sm font-semibold">
          Retour
        </Link>
      </p>
    </Frame>);
}
function safeNext(value) {
    if (!value || !value.startsWith('/') || value.startsWith('//'))
        return '/';
    return value;
}
