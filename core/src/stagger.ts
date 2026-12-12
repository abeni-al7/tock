// Suggests new minutes (and, for DST, hours) that spread jobs out. Each job
// keeps its hour, its days and how often it runs; only where in the hour it
// starts changes.

import { parseCron } from './cron.ts'
import { expand, load, type Run, type Window } from './expand.ts'
import { minuteShape, minuteText, withHour, withMinute } from './schedule.ts'
import type { Job } from './sources.ts'
import { wallFromKey, transitions } from './zone.ts'

export interface Change {
  job: number
  from: string
  to: string
  why: string
}

/** Wall-clock hours the clocks skip or repeat in a zone over the next year. */
export function changingHours(tz: string, now: number): Set<number> {
  // Day-aligned so repeated calls share the cached transitions.
  now = Math.floor(now / 86_400_000) * 86_400_000
  const hours = new Set<number>()
  for (const t of transitions(now, now + 366 * 86_400_000, tz)) {
    const before = t.at / 60_000 + t.from - 1
    const after = t.at / 60_000 + t.to
    const [lo, hi] = before < after ? [before + 1, after - 1] : [after, before]
    for (let k = lo; k <= hi; k += 30) hours.add(wallFromKey(k).hour)
  }
  return hours
}

function prefix(running: Int16Array): Int32Array {
  const p = new Int32Array(running.length + 1)
  for (let i = 0; i < running.length; i++) p[i + 1] = p[i]! + running[i]!
  return p
}

export function stagger(jobs: Job[], w: Window, now: number): { jobs: Job[]; changes: Change[] } {
  const next = jobs.map((j) => ({ ...j }))
  const changes: Change[] = []

  // 1. Jobs at a set hour that the clocks skip or repeat move to the first safe hour after it.
  next.forEach((j, i) => {
    if (j.runner === 'github' || j.cron.hour.star) return
    const bad = changingHours(j.tz, now)
    if (!bad.size || !j.cron.hour.values.some((h) => bad.has(h))) return
    const safe = (h: number) => {
      let x = h
      while (bad.has(x)) x = (x + 1) % 24
      return x
    }
    const hours = [...new Set(j.cron.hour.values.map(safe))].sort((a, b) => a - b)
    const text = hours.join(',')
    const schedule = withHour(j.cron, text)
    const hh = (h: number) => String(h).padStart(2, '0')
    const badHours = j.cron.hour.values.filter((h) => bad.has(h))
    changes.push({ job: i, from: j.schedule, to: schedule, why: `In ${j.tz} the clocks skip or repeat ${badHours.map((h) => `${hh(h)}:00 to ${hh(h)}:59`).join(' and ')} twice a year; ${hours.map((h) => `${hh(h)}:00`).join(', ')} happens once every night.` })
    next[i] = { ...j, schedule, cron: parseCron(schedule) }
  })

  // 2. Spread start minutes. Longest jobs are placed first; each takes the minute
  //    where it overlaps least with what is already placed.
  const base = expand(next, w)
  const n = Math.ceil((w.end - Math.floor(w.start / 60_000) * 60_000) / 60_000)
  const origin = Math.floor(w.start / 60_000) * 60_000
  const runsOf = new Map<number, Run[]>()
  for (const r of base) if (!r.skipped) runsOf.set(r.job, [...(runsOf.get(r.job) ?? []), r])

  // Only jobs that start in the same minute as another job move (and GitHub jobs at minute 0).
  const startsAt = new Map<number, Set<number>>()
  for (const r of base) if (!r.skipped) startsAt.set(r.start, (startsAt.get(r.start) ?? new Set()).add(r.job))
  const crowded = new Set<number>()
  for (const set of startsAt.values()) if (set.size > 1) for (const i of set) crowded.add(i)
  const movable = next
    .map((j, i) => ({ i, j, shape: minuteShape(j.cron) }))
    .filter((x) => x.shape && (x.shape.step === 60 || x.shape.step >= 5))
    .filter((x) => crowded.has(x.i) || (x.j.runner === 'github' && x.j.cron.minute.values.includes(0)))
  const fixed = new Set(next.map((_, i) => i).filter((i) => !movable.some((m) => m.i === i)))

  const running = new Int16Array(n)
  const starting = new Int16Array(n)
  const place = (rs: Run[], shift: number) => {
    for (const r of rs) {
      const a = Math.floor((r.start - origin) / 60_000) + shift
      if (a < 0 || a >= n) continue
      starting[a]!++
      const len = Math.max(1, Math.round((r.end - r.start) / 60_000))
      for (let m = a; m < Math.min(n, a + len); m++) running[m]!++
    }
  }
  for (const i of fixed) place(runsOf.get(i) ?? [], 0)

  movable.sort((a, b) => (b.j.minutes ?? 1) - (a.j.minutes ?? 1) || a.i - b.i)
  for (const { i, j, shape } of movable) {
    const rs = runsOf.get(i) ?? []
    const p = prefix(running)
    let best = shape!.offset
    let bestScore = Infinity
    for (let o = 0; o < shape!.step; o++) {
      const shift = o - shape!.offset
      let score = 0
      for (const r of rs) {
        const a = Math.floor((r.start - origin) / 60_000) + shift
        if (a < 0 || a >= n) continue
        const len = Math.max(1, Math.round((r.end - r.start) / 60_000))
        score += p[Math.min(n, a + len)]! - p[a]! + 4 * starting[a]!
      }
      // GitHub is busiest at the top of the hour.
      if (j.runner === 'github' && o === 0) score += 1000
      // Prefer staying put, then a small move.
      const cost = score * 1000 + Math.abs(shift)
      if (cost < bestScore) {
        bestScore = cost
        best = o
      }
    }
    place(rs, best - shape!.offset)
    if (best !== shape!.offset) {
      const schedule = withMinute(next[i]!.cron, minuteText(shape!.step, best))
      const earlier = changes.find((c) => c.job === i)
      if (earlier) {
        earlier.to = schedule
        earlier.why += ` It also starts at minute ${best} to keep clear of other jobs.`
      } else {
        changes.push({ job: i, from: j.schedule, to: schedule, why: shape!.step === 60 ? `Starts at minute ${best}, clear of the other jobs.` : `Every ${shape!.step} minutes from minute ${best}, clear of the other jobs.` })
      }
      next[i] = { ...next[i]!, schedule, cron: parseCron(schedule) }
    }
  }
  changes.sort((a, b) => a.job - b.job)
  return { jobs: next, changes }
}

export { load }
