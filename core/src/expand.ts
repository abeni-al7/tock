// Turns jobs into the runs they make over a window of real time.
//
// Daylight saving time is where schedulers differ:
// - cron (Vixie and cronie): a job at a fixed time inside the skipped hour runs
//   right after the jump; one inside the repeated hour runs once. Jobs with "*"
//   in the minute or hour follow the wall clock as it is.
// - Kubernetes (robfig/cron in the controller): follows the wall clock, so a
//   time inside the skipped hour never comes and a time inside the repeated
//   hour comes twice.
// - GitHub Actions: always UTC, so there is no DST to handle.

import { isFixedTime, matches, type Wall } from './cron.ts'
import type { Job } from './sources.ts'
import { offsetAt, transitions, wallFromKey } from './zone.ts'

export type DstEffect = 'moved' | 'skipped' | 'twice' | 'once'

export interface Run {
  job: number
  /** Start, ms since the epoch. */
  start: number
  /** End: start plus the job's minutes, or cut short by a later run under Replace. */
  end: number
  /** Wall clock in the job's own zone when it was due. */
  due: Wall
  dst?: { kind: 'gap' | 'overlap'; effect: DstEffect }
  /** Not run: the time never came (DST gap) or the last run was still going under Forbid. */
  skipped?: 'dst' | 'busy'
  /** Started while its own previous run was still going (Allow). */
  stacked?: boolean
  /** Stopped early because the next run replaced it (Replace). */
  replaced?: boolean
}

export interface Window {
  start: number
  end: number
}

/** Minutes a run lasts when nobody said: one minute, so it still shows. */
export const UNKNOWN_MINUTES = 1

interface Segment {
  from: number
  offset: number
}

function segments(w: Window, tz: string): Segment[] {
  const first: Segment = { from: w.start, offset: offsetAt(w.start, tz) }
  return [first, ...transitions(w.start, w.end, tz).map((t) => ({ from: t.at, offset: t.to }))]
}

function duration(j: Job): number {
  return (j.minutes ?? UNKNOWN_MINUTES) * 60_000
}

/** Runs of every job inside the window, in start order. */
export function expand(jobs: Job[], w: Window): Run[] {
  const runs: Run[] = []
  const byZone = new Map<string, number[]>()
  jobs.forEach((j, i) => byZone.set(j.tz, [...(byZone.get(j.tz) ?? []), i]))
  const start = Math.floor(w.start / 60_000) * 60_000

  for (const [tz, members] of byZone) {
    const segs = segments({ start, end: w.end }, tz)
    let seg = 0
    let prevKey: number | null = null
    let highKey = -Infinity
    // Wall minute -> runs started at it, to mark both copies of a repeated time.
    const seen = new Map<number, Run[]>()
    for (let t = start; t < w.end; t += 60_000) {
      while (seg + 1 < segs.length && segs[seg + 1]!.from <= t) seg++
      const key = t / 60_000 + segs[seg]!.offset
      const wall = wallFromKey(key)

      // Spring forward: wall minutes between the last one and this one never happened.
      if (prevKey !== null && key - prevKey > 1) {
        for (const i of members) {
          const j = jobs[i]!
          if (j.runner === 'github') continue
          let moved = false
          for (let k = prevKey + 1; k < key; k++) {
            const missed = wallFromKey(k)
            if (!matches(j.cron, missed)) continue
            if (j.runner === 'cron' && isFixedTime(j.cron)) {
              if (!moved) runs.push({ job: i, start: t, end: t + duration(j), due: missed, dst: { kind: 'gap', effect: 'moved' } })
              moved = true
            } else if (!j.cron.hour.star) {
              runs.push({ job: i, start: t, end: t, due: missed, dst: { kind: 'gap', effect: 'skipped' }, skipped: 'dst' })
            }
          }
        }
      }

      const repeat = key <= highKey
      for (const i of members) {
        const j = jobs[i]!
        if (!matches(j.cron, wall)) continue
        // Jobs with "*" in the hour run by elapsed time anyway; only a set hour can come twice.
        if (repeat && j.runner !== 'github' && !j.cron.hour.star) {
          const first = seen.get(key)?.filter((r) => r.job === i) ?? []
          if (j.runner === 'cron' && isFixedTime(j.cron)) {
            for (const r of first) r.dst = { kind: 'overlap', effect: 'once' }
            continue
          }
          for (const r of first) r.dst = { kind: 'overlap', effect: 'twice' }
          const run: Run = { job: i, start: t, end: t + duration(j), due: wall, dst: { kind: 'overlap', effect: 'twice' } }
          runs.push(run)
          continue
        }
        const run: Run = { job: i, start: t, end: t + duration(j), due: wall }
        runs.push(run)
        seen.set(key, [...(seen.get(key) ?? []), run])
      }
      if (seen.size > 600) {
        for (const k of seen.keys()) if (k < key - 300) seen.delete(k)
      }
      highKey = Math.max(highKey, key)
      prevKey = key
    }
  }

  runs.sort((a, b) => a.start - b.start || a.job - b.job)
  applyPolicies(jobs, runs)
  return runs
}

/** What each job's overlap policy does when a run is due while the last one is still going. */
function applyPolicies(jobs: Job[], runs: Run[]) {
  const last = new Map<number, Run>()
  for (const r of runs) {
    if (r.skipped) continue
    const prev = last.get(r.job)
    if (prev && prev.end > r.start) {
      const policy = jobs[r.job]!.policy
      if (policy === 'Forbid') {
        r.skipped = 'busy'
        r.end = r.start
        continue
      }
      if (policy === 'Replace') {
        prev.end = r.start
        prev.replaced = true
      } else {
        r.stacked = true
      }
    }
    last.set(r.job, r)
  }
}

export interface Load {
  /** Jobs running in each minute of the window. */
  running: Int16Array
  /** Jobs starting in each minute. */
  starting: Int16Array
  start: number
}

export function load(runs: Run[], w: Window): Load {
  const start = Math.floor(w.start / 60_000) * 60_000
  const n = Math.ceil((w.end - start) / 60_000)
  const running = new Int16Array(n)
  const starting = new Int16Array(n)
  for (const r of runs) {
    if (r.skipped) continue
    const a = Math.floor((r.start - start) / 60_000)
    if (a < 0 || a >= n) continue
    starting[a]!++
    const b = Math.min(n, Math.max(a + 1, Math.ceil((r.end - start) / 60_000)))
    for (let m = a; m < b; m++) running[m]!++
  }
  return { running, starting, start }
}
