const PREFIX = 'cauris:cache:v1:';
export function readCache(slug) {
    try {
        const raw = localStorage.getItem(PREFIX + slug);
        if (!raw)
            return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.tontine?.id || !Array.isArray(parsed.members))
            return null;
        return parsed;
    }
    catch {
        return null;
    }
}
export function writeCache(slug, bundle) {
    try {
        localStorage.setItem(PREFIX + slug, JSON.stringify(bundle));
    }
    catch {
        // L'appareil peut refuser l'écriture. L'app continue en mémoire.
    }
}
export function clearTontineLocalData(slug, tontineId) {
    const endpoints = new Set();
    const retainedEndpoints = new Set();
    localStorage.removeItem(PREFIX + slug);
    localStorage.removeItem(IDENTITY + slug);
    localStorage.removeItem(LEGACY_IDENTITY + slug);
    localStorage.removeItem(SKIP + slug);
    const pushPrefix = `cauris:push:${slug}:`;
    for (let index = localStorage.length - 1; index >= 0; index--) {
        const key = localStorage.key(index);
        if (!key?.startsWith(pushPrefix)) continue;
        try {
            const preference = JSON.parse(localStorage.getItem(key) ?? 'null');
            if (preference?.endpoint) endpoints.add(preference.endpoint);
        } catch {
            // Remove malformed preferences as part of the same cleanup.
        }
        localStorage.removeItem(key);
    }
    for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (!key?.startsWith('cauris:push:')) continue;
        try {
            const preference = JSON.parse(localStorage.getItem(key) ?? 'null');
            if (preference?.endpoint) retainedEndpoints.add(preference.endpoint);
        } catch {
            // Ignore malformed preferences from other tontines.
        }
    }
    if (tontineId) {
        const prefix = `cauris:seen:${tontineId}:`;
        for (let index = sessionStorage.length - 1; index >= 0; index--) {
            const key = sessionStorage.key(index);
            if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
        }
    }
    return [...endpoints].filter((endpoint) => !retainedEndpoints.has(endpoint));
}
const IDENTITY = 'cauris:identity:v2:';
const LEGACY_IDENTITY = 'cauris:identity:v1:';
const SKIP = 'cauris:skip:v1:';
export function readIdentity(slug) {
    try {
        const saved = localStorage.getItem(IDENTITY + slug);
        if (saved) {
            const identity = JSON.parse(saved);
            if (identity?.memberId && identity?.name)
                return identity;
        }
        const legacyName = localStorage.getItem(LEGACY_IDENTITY + slug);
        return legacyName ? { memberId: null, name: legacyName } : null;
    }
    catch {
        return null;
    }
}
export function writeIdentity(slug, identity) {
    try {
        localStorage.setItem(IDENTITY + slug, JSON.stringify(identity));
        localStorage.removeItem(LEGACY_IDENTITY + slug);
        localStorage.removeItem(SKIP + slug);
    }
    catch {
        // ignore
    }
}
export function clearIdentity(slug) {
    try {
        localStorage.removeItem(IDENTITY + slug);
        localStorage.removeItem(LEGACY_IDENTITY + slug);
    }
    catch {
        // ignore
    }
}
export function readSkipped(slug) {
    try {
        return localStorage.getItem(SKIP + slug) === '1';
    }
    catch {
        return false;
    }
}
export function writeSkipped(slug) {
    try {
        localStorage.setItem(SKIP + slug, '1');
    }
    catch {
        // ignore
    }
}
export function clearSkipped(slug) {
    try {
        localStorage.removeItem(SKIP + slug);
    }
    catch {
        // ignore
    }
}
