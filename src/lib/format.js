import { parseIsoDate } from './weeks';
export function formatAmount(amount, currency) {
    const formatted = new Intl.NumberFormat('fr-FR', {
        maximumFractionDigits: 0,
        useGrouping: true,
    })
        .format(Math.round(amount))
        .replace(/[\u00a0\u202f]/g, ' ');
    return `${formatted}\u00a0${currency}`;
}
export function formatLongDate(iso) {
    const { y, m, d } = parseIsoDate(iso);
    return new Intl.DateTimeFormat('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date(y, m - 1, d));
}
export function formatDayMonth(iso) {
    const { y, m, d } = parseIsoDate(iso);
    return new Intl.DateTimeFormat('fr-FR', {
        day: 'numeric',
        month: 'short',
    }).format(new Date(y, m - 1, d));
}
export function formatRange(start, end) {
    if (start === end)
        return formatDayMonth(start);
    return `${formatDayMonth(start)} — ${formatDayMonth(end)}`;
}
export function formatDeadlineLabel(date) {
    const day = new Intl.DateTimeFormat('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    }).format(date);
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${day} à ${hh} h ${mm}`;
}
export function formatWhen(isoTimestamp) {
    const date = new Date(isoTimestamp);
    const day = new Intl.DateTimeFormat('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    }).format(date);
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${day} à ${hh} h ${mm}`;
}
