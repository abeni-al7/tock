// Wall-clock time in an IANA zone, from the browser's or Node's own tz data.

import type { Wall } from './cron.ts'

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
    })
    formatters.set(tz, f)
  }
  return f
}

const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

export function isZone(tz: string): boolean {
  try {
    formatter(tz)
    return true
  } catch {
    return false
  }
}

/** The wall-clock reading of an instant in a zone. */
export function wallAt(ms: number, tz: string): Wall {
  const parts: Record<string, string> = {}
  for (const p of formatter(tz).formatToParts(ms)) parts[p.type] = p.value
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: WEEKDAY[parts.weekday!]!,
  }
}

/** Minutes the zone is ahead of UTC at an instant. */
export function offsetAt(ms: number, tz: string): number {
  const w = wallAt(ms, tz)
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute)
  return Math.round((asUtc - Math.floor(ms / 60_000) * 60_000) / 60_000)
}

/** Wall minute as a sortable number: minutes since 1970-01-01 00:00 on the wall. */
export function wallKey(w: Wall): number {
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute) / 60_000
}

export function wallFromKey(key: number): Wall {
  const d = new Date(key * 60_000)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), weekday: d.getUTCDay() }
}

export interface Transition {
  /** First instant on the new offset. */
  at: number
  from: number
  to: number
}

/** Offset changes inside [start, end), found by a coarse scan then bisection. */
const transitionCache = new Map<string, Transition[]>()

export function transitions(start: number, end: number, tz: string): Transition[] {
  const id = `${tz}|${start}|${end}`
  const hit = transitionCache.get(id)
  if (hit) return hit
  if (transitionCache.size > 200) transitionCache.clear()
  const out = scan(start, end, tz)
  transitionCache.set(id, out)
  return out
}

function scan(start: number, end: number, tz: string): Transition[] {
  const out: Transition[] = []
  const step = 3_600_000
  let prev = offsetAt(start, tz)
  for (let t = start + step; t <= end + step; t += step) {
    const cur = offsetAt(t, tz)
    if (cur === prev) continue
    let lo = t - step
    let hi = t
    while (hi - lo > 60_000) {
      const mid = lo + Math.floor((hi - lo) / 120_000) * 60_000
      if (offsetAt(mid, tz) === prev) lo = mid
      else hi = mid
    }
    if (hi >= start && hi < end) out.push({ at: hi, from: prev, to: cur })
    prev = cur
  }
  return out
}
