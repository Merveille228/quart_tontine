const KNOWN = [
    'Nom invalide (1 à 40 caractères).',
    'Les inscriptions sont fermées.',
    'Tontine introuvable.',
    'Suppression refusée : vous devez être l’organisateur de cette tontine.',
    'Nombre maximum de membres atteint.',
];
export function errorMessage(error) {
    const message = typeof error === 'object' && error !== null && 'message' in error
        ? String(error.message)
        : '';
    if (KNOWN.includes(message))
        return message;
    if (/invalid login credentials/i.test(message))
        return 'Email ou mot de passe incorrect.';
    if (/email not confirmed/i.test(message)) {
        return 'Confirmez l’adresse email avant de vous connecter. Le message est dans votre boîte de réception.';
    }
    if (/already registered|user already/i.test(message))
        return 'Un compte existe déjà avec cet email.';
    if (/password/i.test(message) && /weak|short|least|6/i.test(message)) {
        return 'Le mot de passe doit contenir au moins 8 caractères.';
    }
    if (/duplicate key|unique constraint/i.test(message))
        return 'Cette information existe déjà.';
    if (/failed to fetch|networkerror|network request failed|load failed/i.test(message)) {
        return 'Connexion impossible. Vérifiez le réseau.';
    }
    if (/invalid api key|jwt|apikey/i.test(message)) {
        return 'La configuration Supabase est refusée. Vérifiez l’URL et la clé anon.';
    }
    if (error?.code === '42501' || /row-level security|permission denied/i.test(message)) {
        return 'Modification refusée : reconnecte-toi avec le compte organisateur.';
    }
    return 'L’opération a échoué. Réessayez dans un instant.';
}
export function cleanName(value) {
    return value.trim().replace(/\s+/g, ' ');
}
export function sameName(a, b) {
    return cleanName(a).toLocaleLowerCase('fr-FR') === cleanName(b).toLocaleLowerCase('fr-FR');
}
