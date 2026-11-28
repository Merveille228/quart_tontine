const ALPHABET = 'abcdefghijkmnopqrstuvwxyz23456789';
export function createSlug(length = 10) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    let slug = '';
    for (const byte of bytes)
        slug += ALPHABET[byte % ALPHABET.length];
    return slug;
}
