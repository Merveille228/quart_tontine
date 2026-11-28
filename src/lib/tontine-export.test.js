import { describe, expect, it } from 'vitest';
import { createTontineCsv } from './tontine-export';

describe('createTontineCsv', () => {
    it('exports members, weekly contributions and payout status with CSV-safe values', () => {
        const csv = createTontineCsv({
            tontine: { name: 'Caisse' },
            members: [
                { id: 'm1', name: '=Awa', position: 1 },
                { id: 'm2', name: 'Moussa', position: 2 },
                { id: 'm3', name: 'En attente', position: null },
            ],
            payments: [{ member_id: 'm1', week_index: 0, paid_at: '2026-01-02T00:00:00Z' }],
            payouts: [{ week_index: 0, paid_at: '2026-01-03T00:00:00Z' }],
        });

        expect(csv).toContain(`"Membre";"";"";"'=Awa"`);
        expect(csv).toContain(`"Cotisation";"1";"'=Awa";"'=Awa";"Payée"`);
        expect(csv).toContain(`"Cotisation";"1";"'=Awa";"Moussa";"En attente"`);
        expect(csv).toContain(`"Remise";"1";"'=Awa";"";"";"";"Remise effectuée"`);
        expect(csv).toContain(`"Membre";"";"";"En attente"`);
    });
});
