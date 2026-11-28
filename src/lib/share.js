export async function shareOrCopy(url, title) {
    if (typeof navigator.share === 'function') {
        try {
            await navigator.share({ title, text: `${title}, le cahier de la tontine`, url });
            return 'shared';
        }
        catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError')
                return 'cancelled';
        }
    }
    return copyText(url);
}
export async function copyText(url) {
    try {
        await navigator.clipboard.writeText(url);
        return 'copied';
    }
    catch {
        return 'failed';
    }
}
