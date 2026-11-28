import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Frame, LoadingColumn } from '../components/Shell';
import { IconChevron } from '../components/Icons';
import { Button, SkeletonBlock } from '../components/ui';
import { formatAmount } from '../lib/format';
import { supabase, supabaseConfigured } from '../lib/supabase';
export function HomePage() {
    const { user, ready, signOut } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [tontines, setTontines] = useState(null);
    const [error, setError] = useState(null);
    const [toast, setToast] = useState(null);
    const [toastWarning, setToastWarning] = useState(null);
    useEffect(() => {
        document.title = 'Cauris';
    }, []);
    useEffect(() => {
        if (!location.state?.toast) return;
        setToast(location.state.toast);
        setToastWarning(location.state.warning ?? null);
        navigate('/', { replace: true, state: null });
    }, [location, navigate]);
    useEffect(() => {
        if (!supabase || !user)
            return;
        let alive = true;
        void supabase
            .from('tontines')
            .select('*')
            .eq('admin_id', user.id)
            .order('created_at', { ascending: false })
            .then(({ data, error: readError }) => {
            if (!alive)
                return;
            if (readError)
                setError('Impossible de charger vos tontines.');
            else
                setTontines((data ?? []));
        });
        return () => {
            alive = false;
        };
    }, [user]);
    if (!supabaseConfigured)
        return <SetupScreen />;
    if (!ready)
        return <LoadingColumn />;
    return (<Frame>
      {user ? (<>
          <h1 className="num text-[2.6rem] leading-none">Vos tontines</h1>
          {toast ? (
            <div className="mt-4 border border-good px-3 py-2 text-sm" role="status">
              <p>{toast}</p>
              {toastWarning ? <p className="mt-1 text-danger">Les notifications de cet appareil n’ont pas pu être désactivées : {toastWarning}</p> : null}
              <Button variant="ghost" className="mt-1 min-h-10 px-2" onClick={() => {
                  setToast(null);
                  setToastWarning(null);
              }}>Fermer</Button>
            </div>
          ) : null}
          <p className="mt-3 max-w-xs text-muted">Chaque groupe a son cahier, son montant et son calendrier.</p>
          <Link to="/nouvelle" className="mt-6 inline-flex min-h-12 items-center bg-ink px-4 font-semibold text-paper">
            Nouvelle tontine
          </Link>
          {error ? <p className="mt-6 text-sm text-danger">{error}</p> : null}
          {tontines == null ? (<div className="mt-8" aria-hidden="true">
              <SkeletonBlock className="h-14 w-full"/>
              <SkeletonBlock className="mt-3 h-14 w-full"/>
            </div>) : tontines.length === 0 ? (<p className="mt-8 text-muted">Aucune tontine pour l’instant.</p>) : (<ul className="mt-8">
              {tontines.map((tontine) => (<li key={tontine.id} className="ledger-line">
                  <Link to={`/t/${tontine.slug}/semaine`} className="flex min-h-16 items-center justify-between gap-3 py-3">
                    <span>
                      <span className="block font-semibold">{tontine.name}</span>
                      <span className="text-sm text-muted">{formatAmount(Number(tontine.amount), tontine.currency)} par semaine</span>
                    </span>
                    <span aria-hidden="true" className="text-muted">
                      <IconChevron direction="right"/>
                    </span>
                  </Link>
                </li>))}
            </ul>)}
          <Button variant="ghost" className="mt-8" onClick={() => void signOut()}>
            Se déconnecter
          </Button>
        </>) : (<>
          <h1 className="num mt-8 text-[2.7rem] leading-[0.95]">Le cahier de la tontine.</h1>
          <p className="mt-4 max-w-[18rem] text-lg">
            Chaque semaine, une personne reçoit la cagnotte. Les autres voient où on en est.
          </p>
          <Link to="/connexion" className="mt-8 inline-flex min-h-12 items-center bg-ink px-4 font-semibold text-paper">
            Espace organisateur
          </Link>
          <p className="mt-6 max-w-xs text-sm text-muted">Les membres ouvrent le lien partagé, sans créer de compte.</p>
          {import.meta.env.DEV ? (<Link to="/exemple" className="mt-8 inline-flex min-h-11 items-center text-sm font-semibold">
              Voir un exemple
            </Link>) : null}
        </>)}
    </Frame>);
}
export function SetupScreen() {
    return (<Frame>
      <h1 className="num text-[2.4rem] leading-none">Configuration</h1>
      <p className="mt-4">L’application parle à Supabase avec deux variables, dans un fichier <span className="font-semibold">.env.local</span>.</p>
      <ol className="mt-4 list-decimal space-y-2 pl-5">
        <li>Copier .env.example vers .env.local</li>
        <li>
          Renseigner <span className="font-semibold">VITE_SUPABASE_URL</span>
        </li>
        <li>
          Renseigner <span className="font-semibold">VITE_SUPABASE_ANON_KEY</span>, la clé anon
        </li>
      </ol>
      <p className="mt-4 text-sm text-muted">Puis relancer le serveur de développement.</p>
      {import.meta.env.DEV ? (<Link to="/exemple" className="mt-8 inline-flex min-h-11 items-center font-semibold">
          Voir un exemple sans Supabase
        </Link>) : null}
    </Frame>);
}
