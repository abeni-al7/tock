import { expand, load, type Load, type Run, type Window } from './expand.ts'
import { findings, peak, SEVERITY_ORDER, type DstView, type Finding, type Peak, type Severity } from './findings.ts'
import { parseSchedules, type Job, type Parsed } from './sources.ts'
import { stagger, type Change } from './stagger.ts'
import { isZone, offsetAt, transitions, wallAt, wallKey } from './zone.ts'

export interface Input {
  text: string
  /** Zone for crontabs without CRON_TZ, and for the week view. */
  tz: string
  /** Run time overrides typed in the job list, by job id. */
  minutes?: Record<string, number>
  now?: number
}

export interface Plan {
  jobs: Job[]
  runs: Run[]
  load: Load
  peak: Peak
  dst: DstView[]
  findings: Finding[]
}

export type Verdict = Severity | 'fine'

export interface Report {
  parsed: Parsed
  tz: string
  week: Window
  current: Plan
  verdict: Verdict
  fix: (Plan & { changes: Change[] }) | null
}

const DAY = 86_400_000

/** Monday 00:00 of the week holding `now`, in the zone. */
export function weekOf(now: number, tz: string): Window {
  const w = wallAt(now, tz)
  const back = (w.weekday + 6) % 7
  const key = wallKey({ ...w, hour: 0, minute: 0 }) - back * 1440
  const start = (key - offsetAt(now, tz)) * 60_000
  const shift = (offsetAt(start, tz) - offsetAt(now, tz)) * 60_000
  return { start: start - shift, end: start - shift + 7 * DAY }
}

function dstViews(jobs: Job[], now: number): DstView[] {
  now = Math.floor(now / DAY) * DAY
  const views: DstView[] = []
  const zones = [...new Set(jobs.filter((j) => j.runner !== 'github').map((j) => j.tz))]
  for (const tz of zones) {
    const members = jobs.map((j, i) => (j.tz === tz ? i : -1)).filter((i) => i >= 0)
    for (const t of transitions(now, now + 366 * DAY, tz).slice(0, 2)) {
      const window = { start: t.at - 30 * 3_600_000, end: t.at + 30 * 3_600_000 }
      const sub = members.map((i) => jobs[i]!)
      const runs = expand(sub, window).map((r) => ({ ...r, job: members[r.job]! }))
      views.push({ tz, at: t.at, kind: t.to > t.from ? 'gap' : 'overlap', window, runs })
    }
  }
  return views.sort((a, b) => a.at - b.at)
}

function plan(parsed: Parsed, jobs: Job[], week: Window, tz: string, now: number): Plan {
  const runs = expand(jobs, week)
  const l = load(runs, week)
  const p = peak(runs, l)
  const dst = dstViews(jobs, now)
  return { jobs, runs, load: l, peak: p, dst, findings: findings({ parsed, jobs, runs, peak: p, dst, display: tz }) }
}

function verdictOf(f: Finding[]): Verdict {
  for (const s of SEVERITY_ORDER) if (s !== 'note' && f.some((x) => x.severity === s)) return s
  return 'fine'
}

export function analyze(input: Input): Report {
  const tz = isZone(input.tz) ? input.tz : 'UTC'
  const now = input.now ?? Date.now()
  const parsed = parseSchedules(input.text, tz)
  for (const j of parsed.jobs) {
    const m = input.minutes?.[j.id]
    if (m !== undefined && m > 0) j.minutes = Math.min(7 * 1440, Math.round(m))
  }
  const week = weekOf(now, tz)
  const current = plan(parsed, parsed.jobs, week, tz, now)
  const verdict = verdictOf(current.findings)
  let fix: Report['fix'] = null
  if (parsed.jobs.length) {
    const s = stagger(parsed.jobs, week, now)
    if (s.changes.length) {
      const noProblems = { ...parsed, problems: [] }
      fix = { ...plan(noProblems, s.jobs, week, tz, now), changes: s.changes }
    }
  }
  return { parsed, tz, week, current, verdict, fix }
}
