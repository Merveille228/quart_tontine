import { describe, expect, it } from 'vitest';
import { formatAmount, formatLongDate, formatRange } from './format';
describe('format français', () => {
    it('écrit le montant avec un séparateur d’espace', () => {
        expect(formatAmount(2500, 'FCFA')).toBe('2 500\u00a0FCFA');
        expect(formatAmount(22500, 'FCFA')).toBe('22 500\u00a0FCFA');
    });
    it('écrit les dates en français', () => {
        expect(formatLongDate('2026-12-05')).toMatch(/5 décembre 2026/);
        expect(formatRange('2026-11-28', '2026-12-04')).toContain('—');
    });
});
