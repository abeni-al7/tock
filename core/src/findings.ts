import type { Load, Run, Window } from './expand.ts'
import { clock, dayDate, listNames, minutes, plural, when } from './format.ts'
import { daysOred, everyMinuteOfHour, leapOnly, neverRuns } from './schedule.ts'
import type { Job, Parsed } from './sources.ts'
import { RUNNER_NAMES } from './sources.ts'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export type Severity = 'broken' | 'dst' | 'overlap' | 'pileup' | 'surprise' | 'note'

export const SEVERITY_ORDER: Severity[] = ['broken', 'dst', 'overlap', 'pileup', 'surprise', 'note']

export interface Finding {
  id: string
  severity: Severity
  title: string
  detail: string
  /** Jobs it is about, by index. */
  jobs: number[]
  /** Run start times to point at in the views. */
  at: number[]
  fix: string
}

export interface DstView {
  tz: string
  /** First instant on the new offset. */
  at: number
  kind: 'gap' | 'overlap'
  window: Window
  runs: Run[]
}

export interface Peak {
  running: number
  runningAt: number
  starting: number
  startingAt: number
  /** Jobs that start in the busiest minute. */
  startingJobs: number[]
}

export function peak(runs: Run[], l: Load): Peak {
  let r = 0
  let ri = 0
  let s = 0
  let si = 0
  for (let i = 0; i < l.running.length; i++) {
    if (l.running[i]! > r) {
      r = l.running[i]!
      ri = i
    }
    if (l.starting[i]! > s) {
      s = l.starting[i]!
      si = i
    }
  }
  const startingAt = l.start + si * 60_000
  return {
    running: r,
    runningAt: l.start + ri * 60_000,
    starting: s,
    startingAt,
    startingJobs: [...new Set(runs.filter((x) => !x.skipped && x.start === startingAt).map((x) => x.job))],
  }
}

/** Starts in one minute before it is worth a finding. */
export const PILEUP_AT = 4

interface Context {
  parsed: Parsed
  jobs: Job[]
  runs: Run[]
  peak: Peak
  dst: DstView[]
  display: string
}

export function findings(c: Context): Finding[] {
  const out: Finding[] = []
  const { jobs } = c
  const name = (i: number) => jobs[i]!.name

  for (const p of c.parsed.problems) {
    out.push({ id: `problem-${p.line}`, severity: 'broken', title: `Line ${p.line} is not read`, detail: p.text ? `“${p.text}”: ${p.message}.` : `${p.message}.`, jobs: [], at: [], fix: 'Fix the line; until then this job does not appear anywhere below.' })
  }

  jobs.forEach((j, i) => {
    if (neverRuns(j.cron)) {
      out.push({ id: `never-${i}`, severity: 'broken', title: `${j.name} never runs`, detail: `\`${j.schedule}\` asks for a day that its months do not have.`, jobs: [i], at: [], fix: 'Pick a day all its months have. For the last day of a month, run daily and check the date in the command: `[ "$(date -d tomorrow +%d)" = 01 ] && run`.' })
    } else if (leapOnly(j.cron)) {
      out.push({ id: `leap-${i}`, severity: 'surprise', title: `${j.name} runs only in leap years`, detail: `\`${j.schedule}\` matches 29 February only, so it runs once every four years.`, jobs: [i], at: [], fix: 'Pick a day every February has, or say in the name that this is intended.' })
    }
    if (everyMinuteOfHour(j.cron)) {
      const hours = j.cron.hour.values.length
      out.push({ id: `every-minute-${i}`, severity: 'surprise', title: `${j.name} runs 60 times in its hour`, detail: `\`${j.schedule}\` has \`*\` in the minute, so it runs every minute from \`${String(j.cron.hour.values[0]).padStart(2, '0')}:00\` to \`:59\`${hours > 1 ? ` in each of ${hours} hours` : ''}, not once.`, jobs: [i], at: [], fix: `Set the minute: \`0 ${j.cron.hour.text} ${j.cron.dom.text} ${j.cron.month.text} ${j.cron.dow.text}\`.` })
    }
    if (daysOred(j.cron)) {
      const days = j.cron.dow.values.map((d) => WEEKDAYS[d]).join(', ')
      out.push({ id: `or-days-${i}`, severity: 'surprise', title: `${j.name} runs on either day, not both`, detail: `\`${j.schedule}\` sets both the day of the month and the day of the week. Cron runs it when either matches: on day \`${j.cron.dom.text}\` of every month and also on every ${days}, not only when they coincide.`, jobs: [i], at: [], fix: 'Schedule on one field and check the other in the command, e.g. `[ "$(date +%u)" = 1 ] && run`.' })
    }
    if (j.runner === 'github' && j.cron.minute.values.includes(0)) {
      out.push({ id: `github-hour-${i}`, severity: 'surprise', title: `${j.name} is due at the top of the hour on GitHub`, detail: 'GitHub delays scheduled workflows at busy times, the start of every hour most of all, and may drop queued runs under heavy load.', jobs: [i], at: [], fix: 'Move it to a minute other than 0, as the suggested schedule does.' })
    }
  })

  // Daylight saving time, for jobs that ask for a set hour.
  for (const v of c.dst) {
    const byJob = new Map<number, Run[]>()
    for (const r of v.runs) if (r.dst) byJob.set(r.job, [...(byJob.get(r.job) ?? []), r])
    for (const [i, rs] of byJob) {
      const j = jobs[i]!
      const r = rs[0]!
      const day = dayDate(r.due)
      const due = clock(r.due)
      if (r.dst!.effect === 'skipped') {
        out.push({ id: `dst-skip-${i}-${v.at}`, severity: 'dst', title: `${j.name} does not run on ${day}`, detail: `In ${j.tz} the clocks jump past \`${due}\` that night. ${RUNNER_NAMES[j.runner]} follows the wall clock, so that run never comes.`, jobs: [i], at: [r.start], fix: `Run it outside the hours the clocks change, or in UTC.` })
      } else if (r.dst!.effect === 'twice') {
        out.push({ id: `dst-twice-${i}-${v.at}`, severity: 'dst', title: `${j.name} runs twice on ${day}`, detail: `In ${j.tz} the clocks go back and \`${due}\` happens twice that night. ${RUNNER_NAMES[j.runner]} runs it both times, ${minutes(Math.round((rs[1]?.start ?? r.start) - r.start) / 60_000)} apart.`, jobs: [i], at: rs.map((x) => x.start), fix: 'Run it outside the hours the clocks change, or in UTC, or make the job safe to run twice.' })
      } else if (r.dst!.effect === 'moved') {
        out.push({ id: `dst-moved-${i}-${v.at}`, severity: 'note', title: `${j.name} runs late on ${day}`, detail: `\`${due}\` does not exist in ${j.tz} that night. cron runs it right after the jump, at \`${when(r.start, j.tz).slice(-5)}\`. Other cron implementations may skip it.`, jobs: [i], at: [r.start], fix: 'Fine on Vixie cron and cronie. Move it out of the changing hours if it also runs elsewhere.' })
      }
    }
  }

  // A job still running when its next run is due.
  jobs.forEach((j, i) => {
    if (j.minutes === null) return
    const mine = c.runs.filter((r) => r.job === i)
    const stacked = mine.filter((r) => r.stacked)
    const busy = mine.filter((r) => r.skipped === 'busy')
    const replaced = mine.filter((r) => r.replaced)
    if (!stacked.length && !busy.length && !replaced.length) return
    const policyText = j.runner === 'cron' ? (j.policy === 'Forbid' ? '`flock -n` skips' : 'cron starts it anyway, so copies pile up') : `\`concurrencyPolicy: ${j.policy}\` ${j.policy === 'Allow' ? 'starts it anyway, so copies pile up' : j.policy === 'Forbid' ? 'skips' : 'stops the running one for'} `
    const n = stacked.length || busy.length || replaced.length
    out.push({
      id: `self-overlap-${i}`,
      severity: 'overlap',
      title: stacked.length ? `${j.name} runs over itself` : busy.length ? `${j.name} skips ${plural(busy.length, 'run')} a week` : `${j.name} is stopped before it finishes`,
      detail: `It takes ${minutes(j.minutes)} but is due every ${minutes(interval(mine))}. ${stacked.length ? `${policyText}: ${plural(n, 'run')} a week start while the last is still going.` : busy.length ? `${j.policy === 'Forbid' && j.runner === 'cron' ? '`flock -n`' : '`concurrencyPolicy: Forbid`'} skips the next run while the last is going.` : `\`concurrencyPolicy: Replace\` stops ${plural(n, 'run')} a week before it ends, so it may never finish.`}`,
      jobs: [i],
      at: (stacked.length ? stacked : busy.length ? busy : replaced).map((r) => r.start).slice(0, 20),
      fix: stacked.length ? (j.runner === 'cron' ? 'Wrap it in `flock -n` so a run is skipped while one is going, or run it less often.' : 'Set `concurrencyPolicy: Forbid`, or run it less often.') : 'Run it less often, or make it faster.',
    })
  })

  // Many jobs starting in the same minute.
  if (c.peak.starting >= PILEUP_AT) {
    const names = c.peak.startingJobs.map(name)
    out.push({
      id: 'pileup',
      severity: 'pileup',
      title: `${c.peak.starting} jobs start at \`${when(c.peak.startingAt, c.display)}\``,
      detail: `${listNames(names)} all start in the same minute. At the busiest moment ${plural(c.peak.running, 'job')} run at once.`,
      jobs: c.peak.startingJobs,
      at: [c.peak.startingAt],
      fix: 'Spread their minutes, as the suggested schedule does. Each job keeps its hour and how often it runs.',
    })
  }

  const unknown = jobs.map((j, i) => (j.minutes === null ? i : -1)).filter((i) => i >= 0)
  if (unknown.length && jobs.length) {
    out.push({ id: 'durations', severity: 'note', title: `${plural(unknown.length, 'job')} without a run time`, detail: `${listNames(unknown.map(name))} ${unknown.length === 1 ? 'is' : 'are'} drawn as one minute, so overlaps involving ${unknown.length === 1 ? 'it' : 'them'} are not counted.`, jobs: unknown, at: [], fix: 'Type a run time in the job list, or add `# takes: 20m` above the line (`tock/takes` for a CronJob annotation).' })
  }

  return out.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity))
}

function interval(runs: Run[]): number {
  let best = Infinity
  for (let i = 1; i < runs.length; i++) best = Math.min(best, runs[i]!.start - runs[i - 1]!.start)
  return Number.isFinite(best) ? Math.round(best / 60_000) : 0
}
