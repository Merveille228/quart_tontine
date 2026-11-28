import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth';
import { clearIdentity, clearSkipped, clearTontineLocalData, readCache, readIdentity, readSkipped, writeCache, writeIdentity, writeSkipped } from '../lib/cache';
import { cleanName, errorMessage, sameName } from '../lib/errors';
import { placedMembers } from '../lib/members';
import { unsubscribeLocalPush } from '../lib/push-preferences';
import { supabase } from '../lib/supabase';
import { TontineContext } from './context';
import { applyPaymentOverrides, applyPayoutOverrides, fetchBundle } from './supabase-data';
export function SupabaseTontineProvider({ slug, children }) {
    const { user } = useAuth();
    const [bundle, setBundle] = useState(null);
    const [loading, setLoading] = useState(true);
    const [missing, setMissing] = useState(false);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);
    const [offline, setOffline] = useState(() => !navigator.onLine);
    const [fromCache, setFromCache] = useState(false);
    const [realtime, setRealtime] = useState(() => (navigator.onLine ? 'connecting' : 'off'));
    const [identity, setIdentity] = useState(() => readIdentity(slug));
    const [identityPrompt, setIdentityPrompt] = useState(false);
    const [skipped, setSkipped] = useState(() => readSkipped(slug));
    const [payOverride, setPayOverride] = useState({});
    const [payoutOverride, setPayoutOverride] = useState({});
    const [payPending, setPayPending] = useState({});
    const [payoutPending, setPayoutPending] = useState({});
    const bundleRef = useRef(null);
    const payTokens = useRef({});
    const payoutTokens = useRef({});
    const payLocks = useRef(new Set());
    const payoutLocks = useRef(new Set());
    bundleRef.current = bundle;
    const selfName = identity?.name ?? null;
    const selfMemberId = identity?.memberId ?? null;
    const reload = useCallback(async () => {
        if (!supabase) {
            setError('Ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY pour ouvrir une tontine.');
            setLoading(false);
            setRealtime('off');
            return;
        }
        const cached = readCache(slug);
        if (cached && !bundleRef.current) {
            setBundle(cached);
            resolveIdentity(cached.members, slug, setIdentity);
            setFromCache(true);
            setLoading(false);
        }
        if (!navigator.onLine) {
            setOffline(true);
            setRealtime('off');
            if (!cached && !bundleRef.current)
                setError('Hors ligne, et aucune version enregistrée sur cet appareil.');
            setLoading(false);
            return;
        }
        try {
            const fresh = await fetchBundle(slug);
            if (!fresh) {
                let endpoints = [];
                setNotice(null);
                try {
                    endpoints = clearTontineLocalData(slug, bundleRef.current?.tontine.id ?? cached?.tontine.id);
                } catch (cause) {
                    setNotice(errorMessage(cause));
                }
                setMissing(true);
                setBundle(null);
                bundleRef.current = null;
                setIdentity(null);
                setSkipped(false);
                setError(null);
                void unsubscribeLocalPush(endpoints).catch((cause) => setNotice(errorMessage(cause)));
            }
            else {
                setBundle(fresh);
                resolveIdentity(fresh.members, slug, setIdentity);
                setMissing(false);
                setError(null);
                setFromCache(false);
                writeCache(slug, fresh);
            }
        }
        catch (cause) {
            if (!cached && !bundleRef.current)
                setError(errorMessage(cause));
            else
                setNotice('La dernière version enregistrée reste affichée. La mise à jour a échoué.');
        }
        finally {
            setLoading(false);
        }
    }, [slug]);
    useEffect(() => {
        setLoading(true);
        setMissing(false);
        setError(null);
        setBundle(null);
        bundleRef.current = null;
        setIdentity(readIdentity(slug));
        setIdentityPrompt(false);
        setSkipped(readSkipped(slug));
        void reload();
    }, [slug, reload]);
    useEffect(() => {
        const onStatus = () => {
            const online = navigator.onLine;
            setOffline(!online);
            setRealtime(online ? 'connecting' : 'off');
            if (online)
                void reload();
        };
        window.addEventListener('online', onStatus);
        window.addEventListener('offline', onStatus);
        return () => {
            window.removeEventListener('online', onStatus);
            window.removeEventListener('offline', onStatus);
        };
    }, [reload]);
    useEffect(() => {
        if (!supabase || !bundle?.tontine.id || !navigator.onLine)
            return;
        const id = bundle.tontine.id;
        let timer = 0;
        const schedule = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => void reload(), 80);
        };
        const channel = supabase
            .channel(`tontine-${id}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'tontines', filter: `id=eq.${id}` }, schedule)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: `tontine_id=eq.${id}` }, schedule)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'payments', filter: `tontine_id=eq.${id}` }, schedule)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'payouts', filter: `tontine_id=eq.${id}` }, schedule)
            .subscribe((status) => {
            if (status === 'SUBSCRIBED')
                setRealtime('live');
            else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED')
                setRealtime('connecting');
        });
        return () => {
            window.clearTimeout(timer);
            void supabase?.removeChannel(channel);
        };
    }, [bundle?.tontine.id, reload]);
    useEffect(() => {
        if (!bundle)
            return;
        setPayOverride((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const [key, want] of Object.entries(prev)) {
                const [memberId, week] = key.split(':');
                const has = bundle.payments.some((payment) => payment.member_id === memberId && payment.week_index === Number(week));
                if (has === want) {
                    delete next[key];
                    changed = true;
                }
            }
            return changed ? next : prev;
        });
        setPayoutOverride((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const [week, want] of Object.entries(prev)) {
                const has = bundle.payouts.some((payout) => payout.week_index === Number(week));
                if (has === want) {
                    delete next[Number(week)];
                    changed = true;
                }
            }
            return changed ? next : prev;
        });
    }, [bundle]);
    const fail = useCallback((cause) => setNotice(errorMessage(cause)), []);
    const value = useMemo(() => {
        const current = bundle;
        const payments = current ? applyPaymentOverrides(current.payments, payOverride, current.tontine.id) : [];
        const payouts = current ? applyPayoutOverrides(current.payouts, payoutOverride, current.tontine.id) : [];
        return {
            path: `/t/${slug}`,
            loading,
            missing,
            error,
            notice,
            clearNotice: () => setNotice(null),
            offline,
            fromCache,
            realtime,
            tontine: current?.tontine ?? null,
            members: current?.members ?? [],
            payments,
            payouts,
            isAdmin: Boolean(user && current && user.id === current.tontine.admin_id),
            selfName,
            selfMemberId,
            identityPrompt,
            skipped,
            reload,
            selectMember(memberId) {
                const member = current?.members.find((entry) => entry.id === memberId);
                if (!member) {
                    setNotice('Ce membre ne fait plus partie de la tontine.');
                    return false;
                }
                const nextIdentity = { memberId: member.id, name: member.name };
                writeIdentity(slug, nextIdentity);
                setIdentity(nextIdentity);
                setIdentityPrompt(false);
                setSkipped(false);
                return true;
            },
            async join(name) {
                const cleaned = cleanName(name);
                if (cleaned.length < 1 || cleaned.length > 40) {
                    setNotice('Le nom doit contenir entre 1 et 40 caractères.');
                    return false;
                }
                if (!supabase)
                    return false;
                const { data, error: joinError } = await supabase.rpc('join_tontine', { slug, member_name: cleaned });
                if (joinError) {
                    setNotice(errorMessage(joinError));
                    return false;
                }
                const member = Array.isArray(data) ? data[0] : data;
                if (!member?.id || !member?.name) {
                    setNotice('Impossible de retrouver votre membre. Réessayez.');
                    return false;
                }
                const nextIdentity = { memberId: member.id, name: member.name };
                writeIdentity(slug, nextIdentity);
                setIdentity(nextIdentity);
                setIdentityPrompt(false);
                setSkipped(false);
                await reload();
                return true;
            },
            skipJoin() {
                writeSkipped(slug);
                setSkipped(true);
                setIdentityPrompt(false);
            },
            reopenJoin() {
                clearSkipped(slug);
                clearIdentity(slug);
                setSkipped(false);
                setIdentity(null);
                setIdentityPrompt(true);
            },
            togglePayment(memberId, weekIndex, paid) {
                if (!supabase || !current)
                    return;
                const key = `${memberId}:${weekIndex}`;
                if (payLocks.current.has(key)) return;
                payLocks.current.add(key);
                const token = (payTokens.current[key] ?? 0) + 1;
                payTokens.current[key] = token;
                setPayPending((prev) => ({ ...prev, [key]: true }));
                setPayOverride((prev) => ({ ...prev, [key]: paid }));
                const request = paid
                    ? supabase.from('payments').insert({ tontine_id: current.tontine.id, member_id: memberId, week_index: weekIndex })
                    : supabase.from('payments').delete().eq('member_id', memberId).eq('week_index', weekIndex);
                void request.then(async ({ error: writeError }) => {
                    if (payTokens.current[key] !== token)
                        return;
                    if (writeError && !(paid && /duplicate|unique/i.test(writeError.message))) {
                        setPayOverride((prev) => {
                            const next = { ...prev };
                            delete next[key];
                            return next;
                        });
                        fail(writeError);
                    }
                    else if (!writeError && paid && current.tontine.push_enabled) {
                        const { error: notificationError } = await supabase.functions.invoke('notify-event', {
                            body: { event: 'payment', slug, weekIndex, memberId },
                        });
                        if (notificationError) setNotice(errorMessage(notificationError));
                    }
                }).catch(fail).finally(() => {
                    if (payTokens.current[key] !== token) return;
                    payLocks.current.delete(key);
                    setPayPending((prev) => {
                        const next = { ...prev };
                        delete next[key];
                        return next;
                    });
                });
            },
            isPaymentPending(memberId, weekIndex) {
                return Boolean(payPending[`${memberId}:${weekIndex}`]);
            },
            togglePayout(weekIndex, done) {
                if (!supabase || !current)
                    return;
                if (payoutLocks.current.has(weekIndex)) return;
                payoutLocks.current.add(weekIndex);
                const token = (payoutTokens.current[weekIndex] ?? 0) + 1;
                payoutTokens.current[weekIndex] = token;
                setPayoutPending((prev) => ({ ...prev, [weekIndex]: true }));
                setPayoutOverride((prev) => ({ ...prev, [weekIndex]: done }));
                const request = done
                    ? supabase.from('payouts').insert({ tontine_id: current.tontine.id, week_index: weekIndex })
                    : supabase.from('payouts').delete().eq('tontine_id', current.tontine.id).eq('week_index', weekIndex);
                void request.then(async ({ error: writeError }) => {
                    if (payoutTokens.current[weekIndex] !== token)
                        return;
                    if (writeError && !(done && /duplicate|unique/i.test(writeError.message))) {
                        setPayoutOverride((prev) => {
                            const next = { ...prev };
                            delete next[weekIndex];
                            return next;
                        });
                        fail(writeError);
                    }
                    else if (!writeError && done && current.tontine.push_enabled) {
                        const { error: notificationError } = await supabase.functions.invoke('notify-event', {
                            body: { event: 'payout', slug, weekIndex },
                        });
                        if (notificationError) setNotice(errorMessage(notificationError));
                    }
                }).catch(fail).finally(() => {
                    if (payoutTokens.current[weekIndex] !== token) return;
                    payoutLocks.current.delete(weekIndex);
                    setPayoutPending((prev) => {
                        const next = { ...prev };
                        delete next[weekIndex];
                        return next;
                    });
                });
            },
            isPayoutPending(weekIndex) {
                return Boolean(payoutPending[weekIndex]);
            },
            async saveReminderSettings(settings) {
                if (!supabase || !current) return false;
                const reminderDays = [...new Set(settings.reminder_days)].sort((a, b) => a - b);
                if (reminderDays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)
                    || !Number.isInteger(settings.reminder_hour)
                    || settings.reminder_hour < 0
                    || settings.reminder_hour > 23) {
                    setNotice('Réglages de rappel invalides.');
                    return false;
                }
                const { error: writeError } = await supabase
                    .from('tontines')
                    .update({
                    push_enabled: Boolean(settings.push_enabled),
                    reminder_days: reminderDays,
                    reminder_hour: settings.reminder_hour,
                })
                    .eq('id', current.tontine.id);
                if (writeError) {
                    fail(writeError);
                    return false;
                }
                setNotice('Réglages de rappel enregistrés.');
                await reload();
                return true;
            },
            async setPushEnabled(enabled) {
                if (!supabase || !current) throw new Error('Supabase n’est pas configuré.');
                const previous = current.tontine.push_enabled;
                setBundle((prev) => (prev
                    ? { ...prev, tontine: { ...prev.tontine, push_enabled: enabled } }
                    : prev));
                try {
                    const { error: writeError } = await supabase
                        .from('tontines')
                        .update({ push_enabled: enabled })
                        .eq('id', current.tontine.id);
                    if (writeError) throw writeError;
                    await reload();
                    return true;
                } catch (cause) {
                    setBundle((prev) => (prev
                        ? { ...prev, tontine: { ...prev.tontine, push_enabled: previous } }
                        : prev));
                    await reload();
                    throw cause;
                }
            },
            async sendReminderNow() {
                if (!supabase || !current) return false;
                try {
                    const { data, error: invokeError } = await supabase.functions.invoke('notify-event', {
                        body: { event: 'manual-reminder', slug },
                    });
                    if (invokeError) {
                        fail(invokeError);
                        return false;
                    }
                    setNotice(`${data?.sent ?? 0} rappel(s) envoyé(s) aux membres concernés.`);
                    return true;
                } catch (cause) {
                    fail(cause);
                    return false;
                }
            },
            async sendTestNotification() {
                if (!supabase || !current || !selfMemberId) {
                    setNotice('Choisissez votre nom dans l’onglet Membres avant le test.');
                    return false;
                }
                try {
                    const { data, error: invokeError } = await supabase.functions.invoke('notify-event', {
                        body: { event: 'test', slug, memberId: selfMemberId },
                    });
                    if (invokeError) {
                        fail(invokeError);
                        return false;
                    }
                    if (!data?.sent) {
                        setNotice('Aucun appareil n’est abonné aux notifications pour ce nom.');
                        return false;
                    }
                    setNotice('Notification de test envoyée.');
                    return true;
                } catch (cause) {
                    fail(cause);
                    return false;
                }
            },
            async saveSettings(settings) {
                if (!supabase || !current)
                    return false;
                const { error: writeError } = await supabase
                    .from('tontines')
                    .update(settings)
                    .eq('id', current.tontine.id);
                if (writeError) {
                    fail(writeError);
                    return false;
                }
                setNotice('Réglages enregistrés.');
                await reload();
                return true;
            },
            async deleteTontine() {
                if (!supabase || !current) throw new Error('Supabase n’est pas configuré.');
                const { error: deleteError } = await supabase.rpc('delete_tontine', {
                    p_tontine_id: current.tontine.id,
                });
                if (deleteError) throw deleteError;
                let pushWarning = null;
                try {
                    const endpoints = clearTontineLocalData(slug, current.tontine.id);
                    await unsubscribeLocalPush(endpoints);
                } catch (cause) {
                    pushWarning = errorMessage(cause);
                }
                return { pushWarning };
            },
            async setJoinOpen(open) {
                if (!supabase || !current) throw new Error('Supabase n’est pas configuré.');
                const previous = current.tontine.join_open;
                setBundle((prev) => (prev ? { ...prev, tontine: { ...prev.tontine, join_open: open } } : prev));
                try {
                    const { error: writeError } = await supabase.from('tontines').update({ join_open: open }).eq('id', current.tontine.id);
                    if (writeError) throw writeError;
                    await reload();
                    return true;
                } catch (cause) {
                    setBundle((prev) => (prev
                        ? { ...prev, tontine: { ...prev.tontine, join_open: previous } }
                        : prev));
                    await reload();
                    throw cause;
                }
            },
            async addMember(name) {
                await insertMember(name, true);
            },
            async placeMember(id) {
                if (!supabase || !current)
                    return;
                const position = nextPosition(current);
                const { error: writeError } = await supabase.from('members').update({ position }).eq('id', id);
                if (writeError)
                    fail(writeError);
                else
                    await reload();
            },
            async removeMember(id) {
                if (!supabase || !current)
                    return;
                const { error: writeError } = await supabase.from('members').delete().eq('id', id);
                if (writeError) {
                    fail(writeError);
                    return;
                }
                const remaining = placedMembers(current.members.filter((member) => member.id !== id));
                for (let index = 0; index < remaining.length; index++) {
                    if (remaining[index].position === index + 1)
                        continue;
                    const { error: orderError } = await supabase.from('members').update({ position: index + 1 }).eq('id', remaining[index].id);
                    if (orderError) {
                        fail(orderError);
                        break;
                    }
                }
                await reload();
            },
            async moveMember(id, direction) {
                if (!supabase || !current)
                    return;
                const ordered = placedMembers(current.members);
                const index = ordered.findIndex((member) => member.id === id);
                const target = index + direction;
                if (index < 0 || target < 0 || target >= ordered.length)
                    return;
                const next = [...ordered];
                const [item] = next.splice(index, 1);
                next.splice(target, 0, item);
                setBundle((prev) => {
                    if (!prev)
                        return prev;
                    const positions = new Map(next.map((member, position) => [member.id, position + 1]));
                    return {
                        ...prev,
                        members: prev.members.map((member) => positions.has(member.id) ? { ...member, position: positions.get(member.id) } : member),
                    };
                });
                for (let position = 0; position < next.length; position++) {
                    if (next[position].position === position + 1)
                        continue;
                    const { error: writeError } = await supabase.from('members').update({ position: position + 1 }).eq('id', next[position].id);
                    if (writeError) {
                        fail(writeError);
                        await reload();
                        return;
                    }
                }
            },
            async resetCycle() {
                if (!supabase || !current)
                    return;
                const id = current.tontine.id;
                setBundle((prev) => (prev ? { ...prev, payments: [], payouts: [] } : prev));
                setPayOverride({});
                setPayoutOverride({});
                const paymentsDelete = await supabase.from('payments').delete().eq('tontine_id', id);
                if (paymentsDelete.error) {
                    fail(paymentsDelete.error);
                    await reload();
                    return;
                }
                const payoutsDelete = await supabase.from('payouts').delete().eq('tontine_id', id);
                if (payoutsDelete.error)
                    fail(payoutsDelete.error);
                await reload();
            },
            example: null,
        };
        async function insertMember(name, placed) {
            if (!supabase || !current)
                return;
            const cleaned = cleanName(name);
            if (cleaned.length < 1 || cleaned.length > 40) {
                setNotice('Le nom doit contenir entre 1 et 40 caractères.');
                return;
            }
            if (current.members.some((member) => sameName(member.name, cleaned))) {
                setNotice('Ce nom est déjà dans la tontine.');
                return;
            }
            if (current.members.length >= 80) {
                setNotice('Nombre maximum de membres atteint.');
                return;
            }
            const { error: writeError } = await supabase.from('members').insert({
                tontine_id: current.tontine.id,
                name: cleaned,
                position: placed ? nextPosition(current) : null,
            });
            if (writeError)
                fail(writeError);
            else
                await reload();
        }
    }, [
        bundle,
        error,
        fail,
        fromCache,
        loading,
        missing,
        notice,
        offline,
        payOverride,
        payPending,
        payoutOverride,
        payoutPending,
        realtime,
        reload,
        identity,
        identityPrompt,
        selfMemberId,
        skipped,
        slug,
        user,
    ]);
    return <TontineContext.Provider value={value}>{children}</TontineContext.Provider>;
}
function resolveIdentity(members, slug, setIdentity) {
    const saved = readIdentity(slug);
    if (!saved) return;
    const member = saved.memberId
        ? members.find((entry) => entry.id === saved.memberId)
        : members.find((entry) => sameName(entry.name, saved.name));
    if (!member) {
        clearIdentity(slug);
        setIdentity(null);
        return;
    }
    const resolved = { memberId: member.id, name: member.name };
    writeIdentity(slug, resolved);
    setIdentity(resolved);
}
function nextPosition(bundle) {
    return placedMembers(bundle.members).reduce((max, member) => Math.max(max, member.position ?? 0), 0) + 1;
}
