import { Coded } from './Coded.tsx'
import { VERDICT_TEXT, clock, dayDate, wallAt, type Finding, type Report, type Severity } from '@tock/core'
import { lane } from '../lib/view.ts'

const VERDICT_LINE: Record<string, string> = {
  broken: 'Some lines are never read or never run.',
  dst: 'A job is skipped, moved or run twice the night the clocks change.',
  overlap: 'A job is still running when its next run is due.',
  pileup: 'Many jobs start in the same minute.',
  surprise: 'A schedule runs more often, less often or later than it reads.',
  fine: 'No pile-ups, no job over itself, nothing broken by the clock change.',
  note: 'No pile-ups, no job over itself, nothing broken by the clock change.',
}

export const SEVERITY_LABEL: Record<Severity, string> = {
  broken: 'Never runs',
  dst: 'Clock change',
  overlap: 'Over itself',
  pileup: 'Pile-up',
  surprise: 'Surprise',
  note: 'Note',
}

const PROBLEM: Severity[] = ['broken', 'dst', 'overlap', 'pileup']

export function VerdictBand({ report }: { report: Report }) {
  const c = report.current
  const runs = c.runs.filter((r) => !r.skipped).length
  const changes = c.dst.map((v) => dayDate(wallAt(v.at, v.tz)))
  const problem = PROBLEM.includes(report.verdict as Severity)
  return (
    <section className={`verdict${problem ? ' is-problem' : ''}`} aria-labelledby="verdict-h">
      <div className="verdict-word">
        <h2 id="verdict-h">{VERDICT_TEXT[report.verdict]}</h2>
        <p>{VERDICT_LINE[report.verdict]}</p>
      </div>
      <dl className="verdict-cells">
        <div>
          <dt>Busiest minute</dt>
          <dd className={c.peak.starting > 1 ? (c.peak.starting >= 4 ? 'is-red' : '') : 'is-prose'}>{c.peak.starting > 1 ? `${c.peak.starting} jobs, ${dayDate(wallAt(c.peak.startingAt, report.tz)).slice(0, 3)} ${clock(wallAt(c.peak.startingAt, report.tz))}` : 'no two jobs start together'}</dd>
        </div>
        <div>
          <dt>Most running at once</dt>
          <dd>{c.peak.running}</dd>
        </div>
        <div>
          <dt>Runs this week</dt>
          <dd>{runs.toLocaleString('en-GB')}</dd>
        </div>
        <div>
          <dt>Clock changes ahead</dt>
          <dd className={changes.length ? '' : 'is-prose'}>{changes.length ? changes.slice(0, 2).join(', ') : 'none in these zones'}</dd>
        </div>
      </dl>
    </section>
  )
}

interface FindingsProps {
  report: Report
  highlight: number | null
  onShow: (f: Finding) => void
}

export function Findings({ report, highlight, onShow }: FindingsProps) {
  const list = report.current.findings
  return (
    <section className="panel findings-panel" aria-labelledby="findings-h">
      <h2 id="findings-h" className="panel-title">
        Findings <span className="count">{list.length}</span>
      </h2>
      {list.length === 0 ? (
        <p className="empty">Nothing to report for this week and the next two clock changes.</p>
      ) : (
        <ol className="findings">
          {list.map((f, i) => (
            <li key={f.id} id={`finding-${i + 1}`} className={`finding${PROBLEM.includes(f.severity) ? ' is-problem' : ''}${highlight === i + 1 ? ' is-lit' : ''}`}>
              <div className="finding-head">
                <span className="finding-n mono">F{i + 1}</span>
                <span className={`sev sev-${f.severity}`}>{SEVERITY_LABEL[f.severity]}</span>
                <h3>
                  <Coded text={f.title} />
                </h3>
              </div>
              <p>
                <Coded text={f.detail} />
              </p>
              {f.jobs.length > 0 && (
                <p className="finding-lanes">
                  <span className="label">Lanes</span>
                  {f.jobs.slice(0, 12).map((j) => (
                    <span key={j} className="lane-tag mono">
                      {lane(j)}
                    </span>
                  ))}
                </p>
              )}
              <p className="finding-fix">
                <span className="label">Fix</span> <Coded text={f.fix} />
              </p>
              {f.at.length > 0 && (
                <button type="button" className="link-btn" onClick={() => onShow(f)}>
                  Show on the roll
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
