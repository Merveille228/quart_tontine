const TIME_ZONE = 'Africa/Lome';

export function localParts(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const date = `${value.year}-${value.month}-${value.day}`;
  const jsDay = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return {
    date,
    hour: Number(value.hour),
    weekday: jsDay === 0 ? 7 : jsDay,
  };
}

function addDays(iso, days) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function weekdayMon1(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

function firstWeekEnd(startDate, weekEndDay) {
  return addDays(startDate, (weekEndDay - weekdayMon1(startDate) + 7) % 7);
}

function getWeekWindow(config, index) {
  const firstEnd = firstWeekEnd(config.startDate, config.weekEndDay);
  const end = addDays(firstEnd, index * 7);
  const start = index === 0 ? config.startDate : addDays(firstEnd, (index - 1) * 7 + 1);
  return { index, start, end };
}

function deadlineAt(config, weekIndex) {
  const week = getWeekWindow(config, weekIndex);
  const date = addDays(week.end, config.deadlineDayOffset);
  const [year, month, day] = date.split('-').map(Number);
  const [hour = '0', minute = '0', second = '0'] = config.deadlineTime.split(':');
  return Date.UTC(year, month - 1, day, Number(hour), Number(minute), Number(second));
}

export function getCurrentReminderWeek(tontine, members, payouts, now) {
  const ordered = members
    .filter((member) => member.position != null)
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  if (ordered.length === 0) return null;

  const { date } = localParts(now);
  if (date < tontine.start_date) return null;
  const config = {
    startDate: tontine.start_date,
    weekEndDay: Number(tontine.week_end_day),
    deadlineDayOffset: Number(tontine.deadline_day_offset),
    deadlineTime: tontine.deadline_time,
    weekCount: ordered.length,
  };
  const lastIndex = ordered.length - 1;
  if (date > getWeekWindow(config, lastIndex).end && now.getTime() > deadlineAt(config, lastIndex)) return null;

  let index = 0;
  for (let weekIndex = 0; weekIndex <= lastIndex; weekIndex++) {
    if (date >= getWeekWindow(config, weekIndex).start) index = weekIndex;
  }
  const paidOut = new Set(payouts.map((payout) => Number(payout.week_index)));
  if (index > 0) {
    const previous = index - 1;
    if (!paidOut.has(previous) && now.getTime() <= deadlineAt(config, previous)) index = previous;
  }
  if (now.getTime() > deadlineAt(config, index)) return null;
  return { weekIndex: index, members: ordered, config };
}

export function getDueReminder(tontine, members, payouts, now) {
  if (!tontine.push_enabled) return null;
  const parts = localParts(now);
  if (parts.hour !== Number(tontine.reminder_hour) || !tontine.reminder_days.includes(parts.weekday)) return null;
  const week = getCurrentReminderWeek(tontine, members, payouts, now);
  if (!week) return null;
  const typeByDay = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  return {
    ...week,
    type: typeByDay[parts.weekday % 7],
  };
}

export function unpaidMembers(members, payments, weekIndex) {
  const paid = new Set(
    payments
      .filter((payment) => Number(payment.week_index) === weekIndex)
      .map((payment) => payment.member_id),
  );
  return members.filter((member) => member.position != null && !paid.has(member.id));
}

export function formatAmount(amount, currency) {
  const value = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
    .format(Math.round(amount))
    .replace(/[\u00a0\u202f]/g, ' ');
  return `${value} ${currency}`;
}

export function formatDeadline(config, weekIndex) {
  const week = getWeekWindow(config, weekIndex);
  const date = addDays(week.end, config.deadlineDayOffset);
  const [year, month, day] = date.split('-').map(Number);
  const [hour = '0', minute = '0'] = config.deadlineTime.split(':');
  const instant = new Date(Date.UTC(year, month - 1, day, Number(hour), Number(minute)));
  const weekday = new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIME_ZONE,
    weekday: 'long',
  }).format(instant);
  const time = Number(minute) === 0 ? `${Number(hour)}h` : `${Number(hour)}h${minute}`;
  return `${weekday} ${time}`;
}

export function reminderBody(tontine, weekIndex, type, config) {
  const amount = formatAmount(tontine.amount, tontine.currency);
  const deadline = formatDeadline(config, weekIndex);
  if (type === 'friday') {
    return `Dernier jour pour cotiser : ta cotisation de ${amount} (semaine ${weekIndex + 1}) n'est pas encore enregistrée. Remise avant ${deadline}.`;
  }
  return `Rappel : ta cotisation de ${amount} (semaine ${weekIndex + 1}) n'est pas encore enregistrée. Remise avant ${deadline}.`;
}

export async function claimNotification(insertLog, row) {
  const { error } = await insertLog(row);
  if (error?.code === '23505') return false;
  if (error?.code === '23503') return false;
  if (error) throw error;
  return true;
}
