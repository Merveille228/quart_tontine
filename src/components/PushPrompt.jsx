import { useEffect, useState } from 'react';
import { errorMessage } from '../lib/errors';
import { clearPushPreference, readPushPreference, writePushPreference } from '../lib/push-preferences';
import { supabase } from '../lib/supabase';
import { useTontine } from '../tontine/context';
import { Button } from './ui';

const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

export function PushPrompt() {
    const model = useTontine();
    const [subscription, setSubscription] = useState(null);
    const [enabledForMember, setEnabledForMember] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const support = getPushSupport();

    useEffect(() => {
        let active = true;
        if (model.example || !support.available) return () => { active = false; };
        navigator.serviceWorker.ready
            .then((registration) => registration.pushManager.getSubscription())
            .then(async (current) => {
            if (!active) return;
            const preference = model.selfMemberId
                ? readPushPreference(model.tontine.slug, model.selfMemberId)
                : null;
            setEnabledForMember(Boolean(preference));
            if (!current || !model.selfMemberId || !preference) {
                setSubscription(null);
                return;
            }
            setSubscription(current);
            if (supabase) {
                const { error } = await supabase.rpc('register_push', {
                    p_slug: model.tontine.slug,
                    p_member_id: model.selfMemberId,
                    p_subscription: current.toJSON(),
                });
                if (error && active) setMessage(errorMessage(error));
            }
        })
            .catch((error) => {
            if (active) setMessage(errorMessage(error));
        });
        return () => { active = false; };
    }, [model.example, model.selfMemberId, model.tontine.slug, support.available]);

    if (model.example) return null;
    if (!support.available) {
        return (
          <div className="mx-4 mt-3 border border-line px-3 py-2 text-sm" role="status">
            <p>{support.message}</p>
          </div>
        );
    }

    async function enable() {
        if (!model.selfMemberId) {
            model.reopenJoin();
            return;
        }
        if (!supabase) {
            setMessage('Supabase n’est pas configuré.');
            return;
        }
        setBusy(true);
        setMessage('');
        try {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                setMessage(permission === 'denied'
                    ? permissionHelp()
                    : 'Autorise les notifications pour activer les rappels.');
                return;
            }
            const registration = await navigator.serviceWorker.ready;
            const existing = await registration.pushManager.getSubscription();
            const next = existing ?? await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: decodeVapidKey(vapidPublicKey),
                });
            const { error } = await supabase.rpc('register_push', {
                p_slug: model.tontine.slug,
                p_member_id: model.selfMemberId,
                p_subscription: next.toJSON(),
            });
            if (error) {
                if (!existing) await next.unsubscribe();
                throw error;
            }
            writePushPreference(model.tontine.slug, model.selfMemberId, next.endpoint);
            setSubscription(next);
            setEnabledForMember(true);
            setMessage('Rappels activés sur cet appareil.');
        } catch (error) {
            setMessage(errorMessage(error));
        } finally {
            setBusy(false);
        }
    }

    async function disable() {
        setBusy(true);
        setMessage('');
        try {
            if (!supabase || !model.selfMemberId) throw new Error('Choisissez votre nom avant de désactiver les rappels.');
            const registration = await navigator.serviceWorker.ready;
            const current = subscription ?? await registration.pushManager.getSubscription();
            const endpoint = current?.endpoint
                ?? readPushPreference(model.tontine.slug, model.selfMemberId)?.endpoint;
            if (!endpoint) {
                setSubscription(null);
                setEnabledForMember(false);
                return;
            }
            const { data: canUnsubscribe, error } = await supabase.rpc('unregister_push', {
                p_slug: model.tontine.slug,
                p_member_id: model.selfMemberId,
                p_endpoint: endpoint,
            });
            if (error) throw error;
            clearPushPreference(model.tontine.slug, model.selfMemberId);
            if (canUnsubscribe && current) {
                const unsubscribed = await current.unsubscribe();
                if (!unsubscribed) throw new Error('Le navigateur n’a pas désactivé la souscription.');
            }
            setSubscription(null);
            setEnabledForMember(false);
            setMessage('Rappels désactivés sur cet appareil.');
        } catch (error) {
            setMessage(errorMessage(error));
        } finally {
            setBusy(false);
        }
    }

    const permission = Notification.permission;
    return (
      <div className="mx-4 mt-3 border border-line px-3 py-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold">
              {enabledForMember ? 'Rappels activés sur cet appareil' : 'Activer les rappels'}
            </p>
            {!model.selfMemberId ? (
              <p className="mt-1 text-muted">Choisis ton nom pour recevoir les notifications qui te concernent.</p>
            ) : null}
            {permission === 'denied' ? <p className="mt-1 text-muted">{permissionHelp()}</p> : null}
            {message ? <p role="status" className="mt-1 text-muted">{message}</p> : null}
          </div>
          {!model.selfMemberId ? (
            <Button className="shrink-0 px-3" onClick={model.reopenJoin}>Choisir mon nom</Button>
          ) : enabledForMember ? (
            <Button variant="quiet" className="shrink-0 px-3" disabled={busy} onClick={() => void disable()}>
              Désactiver
            </Button>
          ) : permission !== 'denied' ? (
            <Button className="shrink-0 px-3" disabled={busy} onClick={() => void enable()}>
              {busy ? 'Activation…' : 'Activer'}
            </Button>
          ) : null}
        </div>
      </div>
    );
}

function getPushSupport() {
    if (typeof window === 'undefined') return { available: false, message: 'Notifications push indisponibles.' };
    const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = navigator.standalone === true
        || window.matchMedia('(display-mode: standalone)').matches;
    if (isAppleMobile && !standalone) {
        return {
            available: false,
            message: 'Ajoute d’abord l’app à l’écran d’accueil (iOS 16.4 minimum) pour activer les notifications.',
        };
    }
    if (isAppleMobile && (!('PushManager' in window) || !('Notification' in window))) {
        return {
            available: false,
            message: 'Les notifications sur iPhone nécessitent iOS 16.4 ou plus récent et l’app installée sur l’écran d’accueil.',
        };
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        return { available: false, message: 'Les notifications push ne sont pas prises en charge par ce navigateur.' };
    }
    if (!vapidPublicKey) {
        return { available: false, message: 'La clé publique VAPID n’est pas configurée.' };
    }
    return { available: true, message: '' };
}

function decodeVapidKey(value) {
    const padding = '='.repeat((4 - (value.length % 4)) % 4);
    const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

function permissionHelp() {
    return 'Notifications bloquées : autorise-les dans les réglages de ce site ou dans Réglages > Notifications.';
}
