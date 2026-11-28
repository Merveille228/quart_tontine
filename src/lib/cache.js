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
