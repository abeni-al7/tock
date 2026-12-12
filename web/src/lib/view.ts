// Calendar helpers for the page: local days, runs in a range, chords.

import { offsetAt, wallAt, wallKey, type Plan, type Report, type Run } from '@tock/core'

export const HOUR = 3_600_000
export const DAY = 24 * HOUR

/** The instant a wall-clock minute (as a wall key) happens in a zone; the later one when it happens twice. */
export function instantOf(key: number, tz: string): number {
  let t = (key - offsetAt(key * 60_000, tz)) * 60_000
  t = (key - offsetAt(t, tz)) * 60_000
  return t
}

/** Local midnights of the report's week, plus the one after, in the report's zone. */
export function dayEdges(r: Report): number[] {
  const first = wallKey({ ...wallAt(r.week.start, r.tz), hour: 0, minute: 0 })
  return Array.from({ length: 8 }, (_, i) => instantOf(first + i * 1440, r.tz))
}

export function inRange(runs: Run[], a: number, b: number): Run[] {
  return runs.filter((x) => (x.skipped ? x.start >= a && x.start < b : x.end > a && x.start < b))
}

export interface Chord {
  at: number
  jobs: number[]
}

/** Minutes in [a, b) where more than one job starts. */
export function chords(runs: Run[], a: number, b: number, min = 2): Chord[] {
  const by = new Map<number, Set<number>>()
  for (const x of runs) if (!x.skipped && x.start >= a && x.start < b) by.set(x.start, (by.get(x.start) ?? new Set()).add(x.job))
  return [...by].filter(([, s]) => s.size >= min).map(([at, s]) => ({ at, jobs: [...s].sort((p, q) => p - q) })).sort((p, q) => p.at - q.at)
}

/** Index of the day holding an instant, or 0. */
export function dayOf(edges: number[], t: number): number {
  for (let i = 0; i < 7; i++) if (t >= edges[i]! && t < edges[i + 1]!) return i
  return 0
}

export interface DayStats {
  starts: number
  peak: number
  peakAt: number
}

export function dayStats(plan: Plan, edges: number[]): DayStats[] {
  const l = plan.load
  return Array.from({ length: 7 }, (_, d) => {
    let starts = 0
    let peak = 0
    let peakAt = edges[d]!
    const a = Math.max(0, Math.floor((edges[d]! - l.start) / 60_000))
    const b = Math.min(l.starting.length, Math.floor((edges[d + 1]! - l.start) / 60_000))
    for (let m = a; m < b; m++) {
      starts += l.starting[m]!
      if (l.starting[m]! > peak) {
        peak = l.starting[m]!
        peakAt = l.start + m * 60_000
      }
    }
    return { starts, peak, peakAt }
  })
}

export const lane = (i: number) => String(i + 1).padStart(2, '0')

export function runsPerWeek(plan: Plan, job: number): number {
  return plan.runs.filter((x) => x.job === job && !x.skipped).length
}
