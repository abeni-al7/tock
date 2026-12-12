import { Check, Copy, Play } from 'lucide-react'
import { toCrontab, type Report } from '@tock/core'
import { lane } from '../lib/view.ts'
import { useCopied } from './useCopied.ts'

function count(r: Report['current']) {
  const live = r.runs.filter((x) => !x.skipped)
  return {
    starting: r.peak.starting,
    running: r.peak.running,
    stacked: r.runs.filter((x) => x.stacked || x.replaced || x.skipped === 'busy').length,
    dst: r.dst.reduce((n, v) => n + v.runs.filter((x) => x.dst && (x.dst.effect === 'skipped' || x.dst.effect === 'twice')).length, 0),
    runs: live.length,
  }
}

export function FixPanel({ report, onReplay }: { report: Report; onReplay: () => void }) {
  const { copied, copy } = useCopied()
  const fix = report.fix
  if (!fix) {
    return (
      <section className="panel" aria-labelledby="fix-h">
        <h2 id="fix-h" className="panel-title">
          Suggested schedule
        </h2>
        <p className="empty">{report.parsed.jobs.length ? 'Nothing to move: no two jobs start in the same minute and no set hour falls inside a clock change.' : 'Paste schedules to get a suggestion.'}</p>
      </section>
    )
  }
  const a = count(report.current)
  const b = count(fix)
  const rows: [string, number, number][] = [
    ['Jobs starting in the busiest minute', a.starting, b.starting],
    ['Most running at once', a.running, b.running],
    ['Runs over, skipped or stopped by their own last run', a.stacked, b.stacked],
    ['Runs skipped or doubled by the clock change', a.dst, b.dst],
    ['Runs this week', a.runs, b.runs],
  ]
  const text = report.parsed.format === 'crontab' ? toCrontab(fix.jobs) : fix.changes.map((c) => `${report.parsed.jobs[c.job]!.name}: ${c.to}`).join('\n') + '\n'
  return (
    <section className="panel fix" aria-labelledby="fix-h" id="suggested">
      <h2 id="fix-h" className="panel-title">
        Suggested schedule
      </h2>
      <p className="fix-lead">Only start minutes move, and hours that fall inside a clock change. Every job keeps its days and how often it runs.</p>
      <div className="table-scroll">
        <table className="data change-table">
          <thead>
            <tr>
              <th scope="col" className="num">
                Lane
              </th>
              <th scope="col">Job</th>
              <th scope="col">Now</th>
              <th scope="col">Suggested</th>
              <th scope="col">Why</th>
            </tr>
          </thead>
          <tbody>
            {fix.changes.map((c) => (
              <tr key={c.job}>
                <td className="num mono">{lane(c.job)}</td>
                <td className="name">{report.parsed.jobs[c.job]!.name}</td>
                <td className="mono">{c.from}</td>
                <td className="mono is-blue">{c.to}</td>
                <td className="why">{c.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn-ink" onClick={() => copy(text)}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copied ? 'Copied' : report.parsed.format === 'crontab' ? 'Copy the new crontab' : 'Copy the new schedules'}
        </button>
        <button type="button" className="btn btn-line" onClick={onReplay}>
          <Play size={16} aria-hidden="true" /> Draw the week with these
        </button>
      </div>
      <table className="data compare">
        <caption>The same week, before and after</caption>
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col" className="num">
              Yours
            </th>
            <th scope="col" className="num">
              Suggested
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, x, y]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className="num mono">{x.toLocaleString('en-GB')}</td>
              <td className={`num mono${y < x && label !== 'Runs this week' ? ' is-blue is-strong' : ''}`}>{y.toLocaleString('en-GB')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
