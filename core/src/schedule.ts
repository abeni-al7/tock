// Small facts about one cron expression that need no calendar.

import type { Cron } from './cron.ts'

const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** True when no date can match: "0 0 30 2 *", "0 0 31 4,6 *". */
export function neverRuns(c: Cron): boolean {
  if (c.dom.star || !c.dow.star) return false
  return !c.month.values.some((m) => c.dom.values.some((d) => d <= DAYS_IN[m - 1]!))
}

/** Only on 29 February. */
export function leapOnly(c: Cron): boolean {
  return !c.dom.star && c.dow.star && c.month.values.every((m) => m === 2) && c.dom.values.every((d) => d === 29)
}

/** "* 2 * * *": a set hour but every minute of it. */
export function everyMinuteOfHour(c: Cron): boolean {
  return c.minute.star && c.minute.values.length === 60 && !c.hour.star
}

/** Both day fields restricted: cron runs on either, not on both. */
export function daysOred(c: Cron): boolean {
  return !c.dom.star && !c.dow.star
}

/** Five fields with the minute replaced. */
export function withMinute(c: Cron, minute: string): string {
  return [minute, c.hour.text, c.dom.text, c.month.text, c.dow.text].join(' ')
}

export function withHour(c: Cron, hour: string): string {
  return [c.minute.text, hour, c.dom.text, c.month.text, c.dow.text].join(' ')
}

/** The step of a minute field like "*\/15" or "5-59/15", or 60 for one set minute, or null when the minute can't be moved as a whole. */
export function minuteShape(c: Cron): { step: number; offset: number } | null {
  const v = c.minute.values
  if (v.length === 1) return { step: 60, offset: v[0]! }
  const step = v[1]! - v[0]!
  if (60 % step !== 0) return null
  for (let i = 1; i < v.length; i++) if (v[i]! - v[i - 1]! !== step) return null
  if (v.length !== 60 / step) return null
  return { step, offset: v[0]! }
}

export function minuteText(step: number, offset: number): string {
  if (step === 60) return String(offset)
  if (step === 1) return '*'
  return offset === 0 ? `*/${step}` : `${offset}-59/${step}`
}

/** Runs per day, roughly, for labels. */
export function expandedText(c: Cron): string {
  return [c.minute.text, c.hour.text, c.dom.text, c.month.text, c.dow.text].join(' ')
}
