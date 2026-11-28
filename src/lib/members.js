export function sortMembers(members) {
    return [...members].sort((a, b) => {
        if (a.position == null && b.position == null)
            return a.created_at.localeCompare(b.created_at);
        if (a.position == null)
            return 1;
        if (b.position == null)
            return -1;
        return a.position - b.position || a.created_at.localeCompare(b.created_at);
    });
}
export function placedMembers(members) {
    return sortMembers(members).filter((member) => member.position != null);
}
export function waitingMembers(members) {
    return sortMembers(members).filter((member) => member.position == null);
}
export function toWeekConfig(tontine, weekCount) {
    return {
        startDate: tontine.start_date,
        weekEndDay: tontine.week_end_day,
        deadlineDayOffset: tontine.deadline_day_offset,
        deadlineTime: tontine.deadline_time.slice(0, 5),
        weekCount,
    };
}
export function validateSettings(input) {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 80)
        return 'Le nom doit faire entre 1 et 80 caractères.';
    if (!Number.isInteger(input.amount) || input.amount < 1 || input.amount > 100_000_000) {
        return 'Le montant doit être un entier supérieur à zéro.';
    }
    const currency = input.currency.trim();
    if (currency.length < 1 || currency.length > 8)
        return 'La devise doit faire entre 1 et 8 caractères.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.start_date))
        return 'La date de début est invalide.';
    if (input.week_end_day < 1 || input.week_end_day > 7)
        return 'Le jour de fin de semaine est invalide.';
    if (!Number.isInteger(input.deadline_day_offset) || input.deadline_day_offset < 0 || input.deadline_day_offset > 6) {
        return 'Le délai de remise doit être entre 0 et 6 jours.';
    }
    if (!/^\d{2}:\d{2}$/.test(input.deadline_time))
        return 'L’heure de remise est invalide.';
    return {
        name,
        amount: input.amount,
        currency,
        start_date: input.start_date,
        week_end_day: input.week_end_day,
        deadline_day_offset: input.deadline_day_offset,
        deadline_time: input.deadline_time,
    };
}
