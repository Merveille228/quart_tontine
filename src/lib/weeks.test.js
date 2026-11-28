import { describe, expect, it } from 'vitest';
import { addDays, firstWeekEnd, formatCountdown, getActiveWeekIndex, getCyclePhase, getDeadline, getFocusedWeekIndex, getWeekWindow, weekdayMon1, } from './weeks';
/** Groupe de l'exemple : début un samedi, fin le vendredi, remise le samedi à 12 h. */
const group = {
    startDate: '2026-11-28',
    weekEndDay: 5,
    deadlineDayOffset: 1,
    deadlineTime: '12:00',
    weekCount: 9,
};
describe('calendrier de la tontine', () => {
    it('fait finir la première semaine un vendredi', () => {
        const end = firstWeekEnd(group.startDate, 5);
        expect(end).toBe('2026-12-04');
        expect(weekdayMon1(end)).toBe(5);
        const week = getWeekWindow(group, 0);
        expect(week).toEqual({ index: 0, start: '2026-11-28', end: '2026-12-04' });
        expect(weekdayMon1(week.start)).toBe(6);
    });
    it('place la remise le samedi à 12 h', () => {
        const deadline = getDeadline(group, 0);
        expect(deadline.getFullYear()).toBe(2026);
        expect(deadline.getMonth()).toBe(11);
        expect(deadline.getDate()).toBe(5);
        expect(deadline.getHours()).toBe(12);
        expect(deadline.getMinutes()).toBe(0);
        expect(weekdayMon1('2026-12-05')).toBe(6);
    });
    it('change de semaine au passage du vendredi au samedi', () => {
        const fridayNight = new Date(2026, 11, 4, 23, 59);
        const saturdayDawn = new Date(2026, 11, 5, 0, 1);
        expect(getActiveWeekIndex(group, fridayNight)).toBe(0);
        expect(getActiveWeekIndex(group, saturdayDawn)).toBe(1);
        expect(getWeekWindow(group, 1)).toEqual({
            index: 1,
            start: '2026-12-05',
            end: '2026-12-11',
        });
    });
    it('garde la semaine à remettre tant que samedi 12 h n’est pas passé', () => {
        const saturdayMorning = new Date(2026, 11, 5, 11, 0);
        const atNoon = new Date(2026, 11, 5, 12, 0, 0);
        const afterNoon = new Date(2026, 11, 5, 12, 0, 1);
        expect(getFocusedWeekIndex(group, saturdayMorning, new Set())).toBe(0);
        expect(getFocusedWeekIndex(group, atNoon, new Set())).toBe(0);
        expect(getFocusedWeekIndex(group, afterNoon, new Set())).toBe(1);
        expect(getFocusedWeekIndex(group, saturdayMorning, new Set([0]))).toBe(1);
    });
    it('reste sur la première semaine avant le début et sur la dernière après le cycle', () => {
        expect(getActiveWeekIndex(group, new Date(2026, 10, 20, 8, 0))).toBe(0);
        expect(getCyclePhase(group, new Date(2026, 10, 20, 8, 0))).toBe('not-started');
        const lastDeadline = getDeadline(group, 8);
        expect(getActiveWeekIndex(group, lastDeadline)).toBe(8);
        expect(getCyclePhase(group, new Date(lastDeadline.getTime() + 1000))).toBe('ended');
        expect(getCyclePhase(group, new Date(lastDeadline.getTime() - 1000))).toBe('running');
    });
    it('accepte une première semaine courte quand le début tombe un vendredi', () => {
        const short = { ...group, startDate: '2026-11-27' };
        expect(getWeekWindow(short, 0)).toEqual({
            index: 0,
            start: '2026-11-27',
            end: '2026-11-27',
        });
        expect(getWeekWindow(short, 1).start).toBe('2026-11-28');
    });
    it('traverse février bissextile', () => {
        expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
        expect(addDays('2024-02-28', 2)).toBe('2024-03-01');
    });
});
describe('compte à rebours', () => {
    const deadline = new Date(2026, 11, 5, 12, 0, 0);
    it('annonce le délai en jours puis en heures', () => {
        expect(formatCountdown(deadline, new Date(2026, 11, 4, 6, 0)).text).toBe('Remise dans 1 j 6 h');
        expect(formatCountdown(deadline, new Date(2026, 11, 5, 9, 20)).text).toBe('Remise dans 2 h 40 min');
    });
    it('passe en délai dépassé après samedi 12 h', () => {
        const before = formatCountdown(deadline, new Date(2026, 11, 5, 11, 59));
        const after = formatCountdown(deadline, new Date(2026, 11, 5, 12, 1));
        expect(before.overdue).toBe(false);
        expect(after).toEqual({ overdue: true, text: 'Délai dépassé' });
    });
});
