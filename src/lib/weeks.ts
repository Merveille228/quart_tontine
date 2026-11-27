/** 1 = lundi … 7 = dimanche. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface WeekConfig {
  startDate: string
  weekEndDay: Weekday
  deadlineDayOffset: number
  /** Heure locale du groupe, `HH:MM` ou `HH:MM:SS`. */
  deadlineTime: string
  weekCount: number
}

export interface WeekWindow {
  index: number
  start: string
  end: string
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseIsoDate(iso: string): { y: number; m: number; d: number } {
  const match = ISO_DATE.exec(iso)
  if (!match) throw new Error(`Date invalide : ${iso}`)
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  if (m < 1 || m > 12 || d < 1 || d > 31) throw new Error(`Date invalide : ${iso}`)
  return { y, m, d }
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseIsoDate(iso)
  const utc = new Date(Date.UTC(y, m - 1, d + days))
  const yy = utc.getUTCFullYear()
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(utc.getUTCDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

/** 1 = lundi … 7 = dimanche, calculé en date civile, sans heure. */
export function weekdayMon1(iso: string): Weekday {
  const { y, m, d } = parseIsoDate(iso)
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return (js === 0 ? 7 : js) as Weekday
}

export function weekdayLabel(day: Weekday): string {
  return ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][day] ?? ''
}

/** Premier jour de fin de semaine, le jour même si la date de début tombe dessus. */
export function firstWeekEnd(startDate: string, weekEndDay: Weekday): string {
  const delta = (weekEndDay - weekdayMon1(startDate) + 7) % 7
  return addDays(startDate, delta)
}

export function getWeekWindow(config: Pick<WeekConfig, 'startDate' | 'weekEndDay'>, index: number): WeekWindow {
  if (index < 0) throw new Error('Semaine invalide.')
  const firstEnd = firstWeekEnd(config.startDate, config.weekEndDay)
  const end = addDays(firstEnd, index * 7)
  const start = index === 0 ? config.startDate : addDays(firstEnd, (index - 1) * 7 + 1)
  return { index, start, end }
}

export function getDeadline(config: WeekConfig, index: number): Date {
  const week = getWeekWindow(config, index)
  const day = addDays(week.end, config.deadlineDayOffset)
  const { y, m, d } = parseIsoDate(day)
  const [hh = '0', mm = '0', ss = '0'] = config.deadlineTime.split(':')
  return new Date(y, m - 1, d, Number(hh), Number(mm), Number(ss), 0)
}

/**
 * Semaine de collecte qui contient la date civile de `now`.
 * Avant le début : 0. Après la dernière : la dernière.
 */
export function getActiveWeekIndex(config: WeekConfig, now: Date): number {
  if (config.weekCount <= 0) return 0
  const today = toIsoDate(now)
  if (today < config.startDate) return 0
  let active = 0
  const last = config.weekCount - 1
  for (let i = 0; i <= last; i++) {
    const week = getWeekWindow(config, i)
    if (today >= week.start) active = i
  }
  return active
}

/**
 * Semaine à ouvrir par défaut.
 * Le samedi matin, tant que la remise de la semaine finie n'est pas faite
 * et que le délai (samedi 12 h) n'est pas passé, on reste sur cette semaine.
 */
export function getFocusedWeekIndex(
  config: WeekConfig,
  now: Date,
  paidOutWeeks: ReadonlySet<number>,
): number {
  const active = getActiveWeekIndex(config, now)
  if (config.weekCount <= 0 || active === 0) return active
  const previous = active - 1
  if (paidOutWeeks.has(previous)) return active
  const deadline = getDeadline(config, previous)
  if (now.getTime() <= deadline.getTime()) return previous
  return active
}

export type CyclePhase = 'empty' | 'not-started' | 'running' | 'ended'

export function getCyclePhase(config: WeekConfig, now: Date): CyclePhase {
  if (config.weekCount <= 0) return 'empty'
  const today = toIsoDate(now)
  if (today < config.startDate) return 'not-started'
  const last = getWeekWindow(config, config.weekCount - 1)
  const deadline = getDeadline(config, config.weekCount - 1)
  if (today <= last.end || now.getTime() <= deadline.getTime()) return 'running'
  return 'ended'
}

export function formatCountdown(deadline: Date, now: Date): { overdue: boolean; text: string } {
  const ms = deadline.getTime() - now.getTime()
  if (ms < 0) return { overdue: true, text: 'Délai dépassé' }
  if (ms === 0) return { overdue: false, text: 'Remise attendue maintenant' }
  const totalMin = Math.floor(ms / 60_000)
  const days = Math.floor(totalMin / (60 * 24))
  const hours = Math.floor((totalMin % (60 * 24)) / 60)
  const mins = totalMin % 60
  if (days > 0) return { overdue: false, text: `Remise dans ${days} j ${hours} h` }
  if (hours > 0) return { overdue: false, text: `Remise dans ${hours} h ${mins} min` }
  if (mins > 0) return { overdue: false, text: `Remise dans ${mins} min` }
  return { overdue: false, text: 'Remise dans moins d’une minute' }
}
