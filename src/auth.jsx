import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const [session, setSession] = useState(null);
    const [ready, setReady] = useState(!supabase);
    useEffect(() => {
        if (!supabase)
            return;
        let alive = true;
        supabase.auth.getSession().then(({ data }) => {
            if (!alive)
                return;
            setSession(data.session);
            setReady(true);
        });
        const { data } = supabase.auth.onAuthStateChange((_event, next) => {
            setSession(next);
            setReady(true);
        });
        return () => {
            alive = false;
            data.subscription.unsubscribe();
        };
    }, []);
    const value = useMemo(() => {
        return {
            ready,
            user: session?.user ?? null,
            async signIn(email, password) {
                if (!supabase)
                    return 'Supabase n’est pas configuré.';
                const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
                return error ? error.message : null;
            },
            async signUp(email, password) {
                if (!supabase)
                    return 'Supabase n’est pas configuré.';
                const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
                if (error)
                    return error.message;
                if (!data.session)
                    return 'CONFIRM';
                return null;
            },
            async signOut() {
                await supabase?.auth.signOut();
            },
        };
    }, [ready, session]);
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
    const value = useContext(AuthContext);
    if (!value)
        throw new Error('Auth hors contexte');
    return value;
}
