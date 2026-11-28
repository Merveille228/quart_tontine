import { describe, expect, it } from 'vitest';
import { placedMembers, toWeekConfig } from '../lib/members';
import { getActiveWeekIndex, getFocusedWeekIndex } from '../lib/weeks';
import { buildExample } from './fixture';
describe('exemple des 9', () => {
    it('ouvre la troisième semaine, un vendredi, avec six cotisations', () => {
        const now = new Date(2026, 10, 27, 18, 0);
        const bundle = buildExample(now);
        const config = toWeekConfig(bundle.tontine, 9);
        const active = getActiveWeekIndex(config, now);
        expect(active).toBe(2);
        expect(bundle.tontine.start_date).toBe('2026-11-07');
        expect(getFocusedWeekIndex(config, now, new Set(bundle.payouts.map((payout) => payout.week_index)))).toBe(2);
        const paid = bundle.payments.filter((payment) => payment.week_index === 2);
        expect(paid).toHaveLength(6);
        expect(placedMembers(bundle.members)[2]?.name).toBe('Fatou Ndiaye');
    });
    it('reste sur la semaine en cours le samedi matin si la précédente est déjà remise', () => {
        const now = new Date(2026, 10, 28, 10, 0);
        const bundle = buildExample(now);
        const config = toWeekConfig(bundle.tontine, 9);
        const active = getActiveWeekIndex(config, now);
        expect(getFocusedWeekIndex(config, now, new Set(bundle.payouts.map((payout) => payout.week_index)))).toBe(active);
    });
});
