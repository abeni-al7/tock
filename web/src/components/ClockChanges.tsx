import { RUNNER_NAMES, clock, dayDate, wallAt, type DstView, type Plan, type Report } from '@tock/core'
import { HOUR } from '../lib/view.ts'
import { Roll } from './Roll.tsx'

function spliceText(v: DstView): string {
  const before = wallAt(v.at - 60_000, v.tz)
  const after = wallAt(v.at, v.tz)
  const b = clock({ ...before, minute: (before.minute + 1) % 60, hour: before.minute === 59 ? (before.hour + 1) % 24 : before.hour })
  return v.kind === 'gap' ? `Clocks jump from ${b} to ${clock(after)}: that hour is cut from the roll` : `Clocks go back from ${b} to ${clock(after)}: the hour after it is pasted in twice`
}

const EFFECT: Record<string, string> = {
  skipped: 'does not run',
  moved: 'runs late, right after the jump',
  twice: 'runs twice',
  once: 'runs once, as it should',
}

function effects(plan: Plan, v: DstView): string {
  const seen = new Map<number, string>()
  for (const r of v.runs) if (r.dst && !seen.has(r.job)) seen.set(r.job, r.dst.effect)
  return [...seen].map(([j, e]) => `${plan.jobs[j]!.name} ${EFFECT[e] ?? e}.`).join(' ')
}

export function ClockChanges({ report, plan, pencil, lit }: { report: Report; plan: Plan; pencil: 'red' | 'blue'; lit: { jobs: number[]; at: number[] } }) {
  if (!plan.dst.length) {
    return (
      <section className="panel" aria-labelledby="dst-h">
        <h2 id="dst-h" className="panel-title">
          When the clocks change
        </h2>
        <p className="empty">{report.parsed.jobs.length ? 'None of these jobs runs in a zone that changes its clocks in the next year.' : 'Paste schedules to see the nights the clocks change.'}</p>
      </section>
    )
  }
  return (
    <section className="panel" aria-labelledby="dst-h" id="clock-changes">
      <h2 id="dst-h" className="panel-title">
        When the clocks change
      </h2>
      {plan.dst.map((v) => {
        const jobs = plan.jobs.map((j, i) => (j.tz === v.tz ? i : -1)).filter((i) => i >= 0)
        const affected = new Set(v.runs.filter((r) => r.dst).map((r) => r.job))
        const lanes = [...jobs.filter((i) => affected.has(i)), ...jobs.filter((i) => !affected.has(i))].slice(0, 10).sort((a, b) => a - b)
        const from = v.at - 3 * HOUR
        const to = v.at + 3 * HOUR
        const runners = [...new Set(jobs.map((i) => plan.jobs[i]!.runner))].map((x) => RUNNER_NAMES[x])
        return (
          <div key={`${v.tz}-${v.at}`} className="night">
            <h3 className="night-title">
              {dayDate(wallAt(v.at, v.tz))} in {v.tz}
            </h3>
            <p className="night-note">
              {spliceText(v)}, on {runners.join(' and ')}. {affected.size ? effects(plan, v) : 'No job here asks for a time inside it.'}
            </p>
            <Roll
              jobs={plan.jobs}
              lanes={lanes}
              runs={v.runs}
              tz={v.tz}
              from={from}
              to={to}
              scale={112}
              pencil={pencil}
              chordAt={99}
              lit={lit}
              splice={{ at: v.at, kind: v.kind, label: spliceText(v) }}
              label={`Runs around the clock change on ${dayDate(wallAt(v.at, v.tz))}`}
            />
          </div>
        )
      })}
    </section>
  )
}
