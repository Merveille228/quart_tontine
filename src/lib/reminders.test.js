import { describe, expect, it } from 'vitest';
import {
  claimNotification,
  getCurrentReminderWeek,
  getDueReminder,
  reminderBody,
  unpaidMembers,
} from '../../supabase/functions/_shared/reminders.js';

const tontine = {
  id: 'group-1',
  slug: 'abcdefghij',
  amount: 2500,
  currency: 'FCFA',
  start_date: '2026-11-07',
  week_end_day: 5,
  deadline_day_offset: 1,
  deadline_time: '12:00:00',
  push_enabled: true,
  reminder_days: [3, 5],
  reminder_hour: 9,
};

const members = Array.from({ length: 3 }, (_, index) => ({
  id: `member-${index + 1}`,
  name: `Membre ${index + 1}`,
  position: index + 1,
  created_at: `2026-10-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
}));

describe('rappels push', () => {
  it('calcule la semaine en cours avec le calendrier de la tontine', () => {
    const now = new Date('2026-11-25T09:00:00.000Z');
    expect(getCurrentReminderWeek(tontine, members, [], now).weekIndex).toBe(2);
  });

  it('ne déclenche que le mercredi ou vendredi à l’heure de Lomé', () => {
    const wednesday = new Date('2026-11-25T09:00:00.000Z');
    const friday = new Date('2026-11-27T09:00:00.000Z');
    expect(getDueReminder(tontine, members, [], wednesday).type).toBe('wednesday');
    expect(getDueReminder(tontine, members, [], friday).type).toBe('friday');
    expect(getDueReminder(tontine, members, [], new Date('2026-11-25T08:00:00.000Z'))).toBeNull();
    expect(getDueReminder({ ...tontine, reminder_days: [5] }, members, [], wednesday)).toBeNull();
    expect(getDueReminder({ ...tontine, reminder_days: [3] }, members, [], wednesday).type).toBe('wednesday');
    expect(getDueReminder({ ...tontine, reminder_days: [1], reminder_hour: 9 }, members, [], new Date('2026-11-23T09:00:00.000Z')).type)
      .toBe('monday');
  });

  it('ne rappelle que les membres placés dont le paiement manque', () => {
    const waiting = { ...members[2], id: 'waiting', position: null };
    expect(unpaidMembers([...members, waiting], [{ member_id: 'member-1', week_index: 2 }], 2).map((member) => member.id))
      .toEqual(['member-2', 'member-3']);
  });

  it('formate le rappel mercredi avec montant, semaine et échéance', () => {
    const due = getDueReminder(tontine, members, [], new Date('2026-11-25T09:00:00.000Z'));
    expect(reminderBody(tontine, due.weekIndex, due.type, due.config))
      .toBe("Rappel : ta cotisation de 2 500 FCFA (semaine 3) n'est pas encore enregistrée. Remise avant samedi 12h.");
  });

  it('ne crée pas deux entrées de journal pour la même notification', async () => {
    const logged = new Set();
    let inserts = 0;
    const insert = async (row) => {
      const key = `${row.tontine_id}:${row.week_index}:${row.notification_type}:${row.member_id}`;
      if (logged.has(key)) return { error: { code: '23505' } };
      logged.add(key);
      inserts++;
      return { error: null };
    };
    const row = {
      tontine_id: tontine.id,
      week_index: 2,
      notification_type: 'wednesday',
      member_id: members[0].id,
    };
    expect(await claimNotification(insert, row)).toBe(true);
    expect(await claimNotification(insert, row)).toBe(false);
    expect(inserts).toBe(1);
  });

  it('ignore une suppression de tontine pendant la réservation du rappel', async () => {
    expect(await claimNotification(async () => ({ error: { code: '23503' } }), {
      tontine_id: tontine.id,
      week_index: 2,
      notification_type: 'wednesday',
      member_id: members[0].id,
    })).toBe(false);
  });
});
