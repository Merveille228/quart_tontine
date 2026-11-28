import { placedMembers, toWeekConfig } from '../lib/members';
import { getActiveWeekIndex } from '../lib/weeks';
import { addDays, firstWeekEnd } from '../lib/weeks';
export const EXAMPLE_NAMES = [
    'Awa Diop',
    'Moussa Traoré',
    'Fatou Ndiaye',
    'Ibrahim Koné',
    'Mariam Diallo',
    'Jean-Paul Mensah',
    'Aïcha Touré',
    'Kwame Boateng',
    'Yves N’Guessan',
];
/** Début aligné pour que la semaine en cours soit la troisième. */
export function exampleStartDate(todayIso) {
    const currentEnd = firstWeekEnd(todayIso, 5);
    const firstEnd = addDays(currentEnd, -14);
    return addDays(firstEnd, -6);
}
export function buildExample(now) {
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const tontine = {
        id: 'example',
        slug: 'exemple',
        admin_id: 'example-admin',
        name: 'Vendredi des 9',
        amount: 2500,
        currency: 'FCFA',
        start_date: exampleStartDate(today),
        week_end_day: 5,
        deadline_day_offset: 1,
        deadline_time: '12:00:00',
        join_open: true,
        created_at: now.toISOString(),
    };
    const members = EXAMPLE_NAMES.map((name, index) => ({
        id: `m${index}`,
        tontine_id: tontine.id,
        name,
        position: index + 1,
        created_at: now.toISOString(),
    }));
    const active = getActiveWeekIndex(toWeekConfig(tontine, members.length), now);
    const payments = [];
    const payouts = [];
    for (let week = 0; week < active; week++) {
        members.forEach((member, index) => {
            payments.push({
                id: `p-${week}-${index}`,
                tontine_id: tontine.id,
                member_id: member.id,
                week_index: week,
                paid_at: now.toISOString(),
            });
        });
        payouts.push({
            id: `out-${week}`,
            tontine_id: tontine.id,
            week_index: week,
            paid_at: now.toISOString(),
        });
    }
    placedMembers(members)
        .slice(0, 6)
        .forEach((member, index) => {
        payments.push({
            id: `p-now-${index}`,
            tontine_id: tontine.id,
            member_id: member.id,
            week_index: active,
            paid_at: now.toISOString(),
        });
    });
    return { tontine, members, payments, payouts };
}
