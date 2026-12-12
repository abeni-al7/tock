import { RUNNER_NAMES, type Plan, type Report } from '@tock/core'
import { lane, runsPerWeek } from '../lib/view.ts'

const SHORT = { cron: 'cron', kubernetes: 'Kubernetes', github: 'GitHub' }

interface Props {
  report: Report
  plan: Plan
  showFix: boolean
  takes: Record<string, number>
  onTakes: (id: string, minutes: number | null) => void
  onLane: (job: number) => void
}

export function JobList({ report, plan, showFix, takes, onTakes, onLane }: Props) {
  const jobs = report.parsed.jobs
  return (
    <section className="panel jobs" aria-labelledby="jobs-h">
      <h2 id="jobs-h" className="panel-title">
        Jobs <span className="count">{jobs.length}</span>
      </h2>
      {jobs.length === 0 ? (
        <p className="empty">No jobs read yet.</p>
      ) : (
        <div className="table-scroll">
          <table className="data job-table">
            <thead>
              <tr>
                <th scope="col" className="num">
                  Lane
                </th>
                <th scope="col">Job</th>
                <th scope="col">Takes</th>
                <th scope="col" className="num col-runs">
                  Runs a week
                </th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j, i) => {
                const now = plan.jobs[i]!
                const moved = showFix && now.schedule !== j.schedule
                return (
                  <tr key={j.id}>
                    <td className="num mono lane-cell">{lane(i)}</td>
                    <td>
                      <button type="button" className="job-name" onClick={() => onLane(i)} title="Light this lane on the roll">
                        {j.name}
                      </button>
                      <span className={`mono sched${moved ? ' is-blue' : ''}`}>{moved ? now.schedule : j.schedule}</span>
                      <span className="meta">
                        {SHORT[j.runner]}, {j.tz}
                        {j.policy !== 'Allow' ? `, ${j.policy === 'Forbid' ? 'skips if busy' : 'replaces if busy'}` : ''}
                        <span className="only-narrow">, {runsPerWeek(plan, i)} runs a week</span>
                      </span>
                    </td>
                    <td>
                      <label className="takes">
                        <input
                          type="number"
                          min={1}
                          max={10080}
                          inputMode="numeric"
                          className="takes-input mono"
                          aria-label={`${j.name} run time in minutes (${RUNNER_NAMES[j.runner]})`}
                          value={takes[j.id] ?? j.minutes ?? ''}
                          placeholder="?"
                          onChange={(e) => onTakes(j.id, e.target.value === '' ? null : Number(e.target.value))}
                        />
                        <span aria-hidden="true">min</span>
                      </label>
                    </td>
                    <td className="num mono col-runs">{runsPerWeek(plan, i)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
