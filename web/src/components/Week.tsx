import { useEffect, useMemo, useRef, useState } from 'react'
import { clock, dayDate, wallAt, type Plan, type Report } from '@tock/core'
import { DAY, HOUR, dayEdges, dayStats } from '../lib/view.ts'
import { Roll } from './Roll.tsx'
import { PILEUP_AT } from '@tock/core'

interface Props {
  report: Report
  plan: Plan
  which: 'current' | 'fix'
  onWhich: (w: 'current' | 'fix') => void
  day: number
  onDay: (d: number) => void
  lit: { jobs: number[]; at: number[] }
}

/** One day of the week in miniature: every lane, every hole, at a glance. */
function MiniDay({ plan, from, to, lanes }: { plan: Plan; from: number; to: number; lanes: number }) {
  const h = Math.max(1.5, Math.min(5, 44 / Math.max(1, lanes)))
  return (
    <svg viewBox={`0 0 1440 ${lanes * h}`} preserveAspectRatio="none" className="mini" aria-hidden="true">
      {plan.runs.map((r, k) =>
        r.skipped || r.end <= from || r.start >= to ? null : (
          <rect key={k} x={((Math.max(r.start, from) - from) / 60_000)} y={r.job * h + h * 0.15} width={Math.max(8, (Math.min(r.end, to) - Math.max(r.start, from)) / 60_000)} height={h * 0.7} />
        ),
      )}
    </svg>
  )
}

const MIN_SCALE = 26

function useWidth(ref: React.RefObject<HTMLDivElement | null>): number {
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

export function Week(p: Props) {
  const r = p.report
  const edges = useMemo(() => dayEdges(r), [r])
  const stats = useMemo(() => dayStats(p.plan, edges), [p.plan, edges])
  const lanes = useMemo(() => r.parsed.jobs.map((_, i) => i), [r])
  const from = edges[p.day]!
  const to = edges[p.day + 1]!
  const hours = Math.round((to - from) / HOUR)
  const s = stats[p.day]!
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  // Fit the whole day when there is room; below the floor a 5-minute slot gets too thin, so the roll scrolls.
  const lanesCol = width < 600 ? 112 : 148
  const scale = width ? Math.max(MIN_SCALE, Math.min(64, Math.floor((width - lanesCol - 2 - 42) / hours))) : 64

  return (
    <section className="panel roll-panel" aria-labelledby="roll-h" id="roll">
      <div className="panel-head">
        <h2 id="roll-h" className="panel-title">
          The week
        </h2>
        {r.fix && (
          <div className="seg" role="tablist" aria-label="Which schedule to draw">
            <button type="button" role="tab" aria-selected={p.which === 'current'} className={p.which === 'current' ? 'is-on' : ''} onClick={() => p.onWhich('current')}>
              Your schedule
            </button>
            <button type="button" role="tab" aria-selected={p.which === 'fix'} className={p.which === 'fix' ? 'is-on is-blue' : ''} onClick={() => p.onWhich('fix')}>
              Suggested
            </button>
          </div>
        )}
      </div>
      <div className="days" role="tablist" aria-label="Day to cut in full">
        {stats.map((d, i) => (
          <button key={i} type="button" role="tab" aria-selected={p.day === i} className={`day${p.day === i ? ' is-on' : ''}${d.peak >= PILEUP_AT ? ' is-crowded' : ''}`} onClick={() => p.onDay(i)}>
            <span className="day-name">{dayDate(wallAt(edges[i]! + HOUR, r.tz))}</span>
            <MiniDay plan={p.plan} from={edges[i]!} to={edges[i + 1]!} lanes={lanes.length} />
            <span className="day-peak">{d.peak > 1 ? `${d.peak} at ${clock(wallAt(d.peakAt, r.tz))}` : `${d.starts} ${d.starts === 1 ? 'run' : 'runs'}`}</span>
          </button>
        ))}
      </div>
      <p className="roll-note">
        {dayDate(wallAt(from + HOUR, r.tz))} in {r.tz}, {hours === 24 ? '24 hours' : `${hours} hours (the clocks change)`}: {s.starts} {s.starts === 1 ? 'run starts' : 'runs start'}
        {s.peak > 1 ? `, ${s.peak} of them at ${clock(wallAt(s.peakAt, r.tz))}` : ''}. Each lane is a job and each slot a run, as long as it lasts.{' '}
        {p.which === 'fix' ? 'Blue slots are the suggested schedule; the original holes stay faint underneath.' : 'Red pencil circles a minute where four or more jobs start and rings a run that overlaps its own last run or the clock change moves.'}
      </p>
      <div ref={box} className="roll-fit" />
      {width > 0 && hours * scale + 42 > width - lanesCol - 2 && <p className="roll-hint">Scroll the roll sideways for the rest of the day.</p>}
      <Roll
        jobs={r.parsed.jobs}
        lanes={lanes}
        runs={p.plan.runs}
        under={p.which === 'fix' ? r.current.runs : undefined}
        tz={r.tz}
        from={from}
        to={to}
        scale={scale}
        pencil={p.which === 'fix' ? 'blue' : 'red'}
        chordAt={PILEUP_AT}
        lit={p.lit}
        label={`Runs on ${dayDate(wallAt(from + HOUR, r.tz))}`}
      />
      <RunTable report={r} plan={p.plan} from={from} to={to} />
    </section>
  )
}

function RunTable({ report, plan, from, to }: { report: Report; plan: Plan; from: number; to: number }) {
  const rows = plan.runs.filter((x) => x.start >= from && x.start < to).slice(0, 400)
  return (
    <details className="run-list">
      <summary>List this day’s {rows.length} runs</summary>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Starts</th>
              <th scope="col">Ends</th>
              <th scope="col">Job</th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x, k) => (
              <tr key={k}>
                <td className="mono">{clock(wallAt(x.start, report.tz))}</td>
                <td className="mono">{x.skipped ? '' : clock(wallAt(x.end, report.tz))}</td>
                <td>{plan.jobs[x.job]!.name}</td>
                <td>{x.skipped === 'busy' ? 'Skipped, last run still going' : x.skipped === 'dst' ? 'Does not happen: the clocks skip this time' : x.stacked ? 'Starts while its last run is going' : x.replaced ? 'Stopped by its next run' : x.dst?.effect === 'twice' ? 'Runs twice: the hour repeats' : x.dst?.effect === 'moved' ? 'Moved: the clocks skipped its time' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export { DAY }

/** Before any job is read: the roll paper, ruled and empty. */
export function BlankWeek() {
  const hours = Array.from({ length: 25 }, (_, h) => h)
  const lanes = 5
  const scale = 40
  return (
    <section className="panel roll-panel" aria-labelledby="roll-h">
      <h2 id="roll-h" className="panel-title">
        The week
      </h2>
      <p className="roll-note">Each job will get a lane and each run a slot, as long as it lasts.</p>
      <div className="roll">
        <ol className="roll-lanes" aria-hidden="true" style={{ paddingTop: 36 }}>
          {Array.from({ length: lanes }, (_, i) => (
            <li key={i}>
              <span className="lane-n">{String(i + 1).padStart(2, '0')}</span>
            </li>
          ))}
        </ol>
        <div className="roll-scroll">
          <svg width={24 * scale + 42} height={lanes * 28 + 40} className="roll-svg" aria-hidden="true">
            <g transform="translate(0 30)">
              {Array.from({ length: lanes }, (_, i) => (
                <rect key={i} x={0} y={6 + i * 28} width={24 * scale + 42} height={28} className={i % 2 ? 'lane-bg is-alt' : 'lane-bg'} />
              ))}
              {hours.map((h) => (
                <line key={h} x1={30 + h * scale + 0.5} x2={30 + h * scale + 0.5} y1={0} y2={lanes * 28 + 10} className={h % 3 ? 'tick' : 'tick is-major'} />
              ))}
            </g>
            <g className="axis">
              {hours
                .filter((h) => h % 3 === 0 && h < 24)
                .map((h) => (
                  <text key={h} x={34 + h * scale} y={18}>
                    {String(h).padStart(2, '0')}:00
                  </text>
                ))}
            </g>
          </svg>
        </div>
      </div>
    </section>
  )
}
