export function weekLabel(input) {
    if (input.handed)
        return 'Remise faite';
    if (input.complete)
        return 'Complète';
    if (input.today < input.start)
        return 'À venir';
    return 'En cours';
}
