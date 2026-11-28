import { useEffect, useState } from 'react';
import { errorMessage } from '../lib/errors';
import { clearPushPreference, readPushPreference, writePushPreference } from '../lib/push-preferences';
import { supabase } from '../lib/supabase';
import { useTontine } from '../tontine/context';
import { Switch } from './Switch';

const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

export function PushPrompt() {
    const model = useTontine();
    const [subscription, setSubscription] = useState(null);
    const [enabledForMember, setEnabledForMember] = useState(false);
    const [checking, setChecking] = useState(true);
    const [message, setMessage] = useState('');
    const [permission, setPermission] = useState(() => (
        getPushSupport().available ? Notification.permission : 'unsupported'
    ));
    const support = getPushSupport();

    useEffect(() => {
        let active = true;
        if (model.example || !support.available) {
            setChecking(false);
            return () => { active = false; };
        }
        setChecking(true);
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
        })
            .finally(() => {
            if (active) setChecking(false);
        });
        return () => { active = false; };
    }, [model.example, model.selfMemberId, model.tontine.slug, support.available]);

    if (model.example) return null;

    async function enable() {
        if (!model.selfMemberId) {
            throw new Error('Choisis ton nom dans l’onglet Membres avant d’activer les rappels.');
        }
        if (!supabase) {
            throw new Error('Supabase n’est pas configuré.');
        }
        setMessage('');
        const nextPermission = await Notification.requestPermission();
        setPermission(nextPermission);
        if (nextPermission !== 'granted') {
            throw new Error(nextPermission === 'denied'
                ? permissionHelp()
                : 'Autorise les notifications pour activer les rappels.');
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
        try {
            writePushPreference(model.tontine.slug, model.selfMemberId, next.endpoint);
        } catch (cause) {
            const { data: canUnsubscribe, error: unregisterError } = await supabase.rpc('unregister_push', {
                p_slug: model.tontine.slug,
                p_member_id: model.selfMemberId,
                p_endpoint: next.endpoint,
            });
            if (unregisterError) throw unregisterError;
            if (canUnsubscribe) await next.unsubscribe();
            throw cause;
        }
        setSubscription(next);
        setEnabledForMember(true);
        setMessage('Rappels activés sur cet appareil.');
    }

    async function disable() {
        setMessage('');
        if (!supabase || !model.selfMemberId) {
            throw new Error('Choisis ton nom avant de désactiver les rappels.');
        }
        const registration = await navigator.serviceWorker.ready;
        const current = subscription ?? await registration.pushManager.getSubscription();
        const endpoint = current?.endpoint
            ?? readPushPreference(model.tontine.slug, model.selfMemberId)?.endpoint;
        if (!endpoint) {
            setSubscription(null);
            setEnabledForMember(false);
            return true;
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
        return true;
    }

    const disabledReason = !support.available
        ? support.message
        : !model.selfMemberId
            ? 'Choisis ton nom dans l’onglet Membres.'
            : permission === 'denied'
                ? permissionHelp()
                : !supabase
                    ? 'Supabase n’est pas configuré.'
                    : undefined;
    return (
      <div className="mx-4 mt-3 border border-line px-3 py-2 text-sm">
        <Switch
          checked={enabledForMember}
          label="Rappels sur cet appareil"
          description="Reçois les alertes liées au membre choisi sur ce téléphone."
          disabled={Boolean(disabledReason)}
          disabledReason={disabledReason}
          loading={checking}
          onChange={(enabled) => enabled ? enable() : disable()}
        />
        {message ? <p role="status" className="mt-1 text-sm text-muted">{message}</p> : null}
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
