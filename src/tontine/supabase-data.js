import { sortMembers } from '../lib/members';
import { supabase } from '../lib/supabase';
function asTontine(row) {
    return {
        ...row,
        amount: Number(row.amount),
        week_end_day: Number(row.week_end_day),
        deadline_day_offset: Number(row.deadline_day_offset),
    };
}
function asMember(row) {
    return { ...row, position: row.position == null ? null : Number(row.position) };
}
function asPayment(row) {
    return { ...row, week_index: Number(row.week_index) };
}
function asPayout(row) {
    return { ...row, week_index: Number(row.week_index) };
}
export async function fetchBundle(slug) {
    if (!supabase)
        throw new Error('configuration');
    const { data, error } = await supabase.from('tontines').select('*').eq('slug', slug).maybeSingle();
    if (error)
        throw error;
    if (!data)
        return null;
    const tontine = asTontine(data);
    const [membersRes, paymentsRes, payoutsRes] = await Promise.all([
        supabase.from('members').select('*').eq('tontine_id', tontine.id),
        supabase.from('payments').select('*').eq('tontine_id', tontine.id),
        supabase.from('payouts').select('*').eq('tontine_id', tontine.id),
    ]);
    if (membersRes.error)
        throw membersRes.error;
    if (paymentsRes.error)
        throw paymentsRes.error;
    if (payoutsRes.error)
        throw payoutsRes.error;
    return {
        tontine,
        members: sortMembers((membersRes.data ?? []).map(asMember)),
        payments: (paymentsRes.data ?? []).map(asPayment),
        payouts: (payoutsRes.data ?? []).map(asPayout),
    };
}
export function applyPaymentOverrides(server, overrides, tontineId) {
    const next = server.filter((payment) => overrides[`${payment.member_id}:${payment.week_index}`] !== false);
    for (const [key, paid] of Object.entries(overrides)) {
        if (!paid)
            continue;
        const [memberId, week] = key.split(':');
        const weekIndex = Number(week);
        if (next.some((payment) => payment.member_id === memberId && payment.week_index === weekIndex))
            continue;
        next.push({
            id: `pending-${key}`,
            tontine_id: tontineId,
            member_id: memberId,
            week_index: weekIndex,
            paid_at: new Date().toISOString(),
        });
    }
    return next;
}
export function applyPayoutOverrides(server, overrides, tontineId) {
    const next = server.filter((payout) => overrides[payout.week_index] !== false);
    for (const [week, done] of Object.entries(overrides)) {
        if (!done)
            continue;
        const weekIndex = Number(week);
        if (next.some((payout) => payout.week_index === weekIndex))
            continue;
        next.push({
            id: `pending-out-${week}`,
            tontine_id: tontineId,
            week_index: weekIndex,
            paid_at: new Date().toISOString(),
        });
    }
    return next;
}
