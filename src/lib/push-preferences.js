function keyFor(slug, memberId) {
    return `cauris:push:${slug}:${memberId}`;
}

export function readPushPreference(slug, memberId) {
    try {
        return JSON.parse(localStorage.getItem(keyFor(slug, memberId)) ?? 'null');
    } catch {
        return null;
    }
}

export function writePushPreference(slug, memberId, endpoint) {
    localStorage.setItem(keyFor(slug, memberId), JSON.stringify({ endpoint }));
}

export function clearPushPreference(slug, memberId) {
    localStorage.removeItem(keyFor(slug, memberId));
}

export async function unsubscribeLocalPush(endpoints) {
    if (endpoints.length === 0 || !('serviceWorker' in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription || !endpoints.includes(subscription.endpoint)) return;
    const unsubscribed = await subscription.unsubscribe();
    if (!unsubscribed) throw new Error('Le navigateur n’a pas désactivé la souscription aux notifications.');
}
