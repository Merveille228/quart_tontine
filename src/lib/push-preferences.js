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
