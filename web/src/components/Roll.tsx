import { useMemo } from 'react'
import { clock, minutes, wallAt, type Job, type Run } from '@tock/core'
import { HOUR, chords, inRange, lane } from '../lib/view.ts'

/** Where the paper was cut or pasted for a clock change. */
export interface Splice {
  at: number
  kind: 'gap' | 'overlap'
  label: string
}

interface Props {
  jobs: Job[]
  /** Lanes to draw, in lane order. */
  lanes: number[]
  runs: Run[]
  /** The original punching, drawn faint under a suggestion. */
  under?: Run[]
  tz: string
  from: number
  to: number
  /** Pixels per hour. */
  scale: number
  pencil: 'red' | 'blue'
  chordAt: number
  lit: { jobs: number[]; at: number[] }
  splice?: Splice
  label: string
}

const ROW = 28
const AXIS = 30
/** Room above the first lane for the chord counts, so they never cover a run. */
const STRIP = 24
/** Paper before the first hour, so a chord at the window's start still has room. */
const LEAD = 30

function runTitle(j: Job, r: Run, tz: string): string {
  const due = `${String(r.due.hour).padStart(2, '0')}:${String(r.due.minute).padStart(2, '0')}`
  const s = clock(wallAt(r.start, tz))
  if (r.skipped === 'dst') return `${j.name}: due ${due}, a time that does not happen that night, so it does not run`
  if (r.skipped === 'busy') return `${j.name}: due ${s}, skipped because the last run was still going`
  const span = `${s} to ${clock(wallAt(r.end, tz))}${j.minutes ? '' : ' (run time unknown)'}`
  const notes = [
    r.stacked && 'started while its last run was still going',
    r.replaced && 'stopped when the next run started',
    r.dst?.effect === 'moved' && `due ${due}, run after the clocks jumped`,
    r.dst?.effect === 'twice' && `${due} happens twice, so it runs twice`,
    r.dst?.effect === 'once' && `${due} happens twice; cron runs it once`,
  ].filter(Boolean)
  return `${j.name}: ${span}${notes.length ? `, ${notes.join(', ')}` : ''}`
}

export function Roll(p: Props) {
  const width = Math.round(((p.to - p.from) / HOUR) * p.scale) + LEAD + 12
  const x = (t: number) => LEAD + ((t - p.from) / HOUR) * p.scale
  const big = useMemo(() => chords(p.runs, p.from, p.to, p.chordAt).filter((c) => c.jobs.some((j) => p.lanes.includes(j))), [p.runs, p.from, p.to, p.chordAt, p.lanes])
  const TOP = big.length ? STRIP : 6
  const y = (job: number) => TOP + p.lanes.indexOf(job) * ROW
  const height = TOP + p.lanes.length * ROW + 4
  const shown = useMemo(() => inRange(p.runs, p.from, p.to).filter((r) => p.lanes.includes(r.job)), [p.runs, p.from, p.to, p.lanes])
  const ghosts = useMemo(() => (p.under ? inRange(p.under, p.from, p.to).filter((r) => p.lanes.includes(r.job) && !r.skipped) : []), [p.under, p.from, p.to, p.lanes])
  // Where each run is still going when the next one of the same job starts.
  const held = useMemo(() => {
    const out: { job: number; from: number; to: number }[] = []
    const last = new Map<number, Run>()
    for (const r of [...p.runs].sort((a, b) => a.start - b.start)) {
      if (r.skipped) continue
      const prev = last.get(r.job)
      if (r.stacked && prev && prev.end > r.start) out.push({ job: r.job, from: r.start, to: Math.min(prev.end, p.to) })
      last.set(r.job, r)
    }
    return out.filter((h) => h.to > p.from && h.from < p.to && p.lanes.includes(h.job))
  }, [p.runs, p.from, p.to, p.lanes])

  const ticks: { t: number; text: string; major: boolean }[] = []
  for (let t = Math.ceil(p.from / (HOUR / 2)) * (HOUR / 2); t <= p.to; t += HOUR / 2) {
    const w = wallAt(t, p.tz)
    ticks.push({ t, text: clock(w), major: w.minute === 0 })
  }

  return (
    <div className="roll" style={{ ['--roll-h' as string]: `${height}px` }}>
      <ol className="roll-lanes" aria-hidden="true" style={{ paddingTop: AXIS + TOP }}>
        {p.lanes.map((i) => (
          <li key={i} className={p.lit.jobs.includes(i) ? 'is-lit' : ''}>
            <span className="lane-n">{lane(i)}</span>
            <span className="lane-name">{p.jobs[i]!.name}</span>
          </li>
        ))}
      </ol>
      <div className="roll-scroll" tabIndex={0} role="region" aria-label={`${p.label}, scroll sideways`}>
        <svg width={width} height={height + AXIS} role="img" aria-label={p.label} className={`roll-svg pencil-${p.pencil}`}>
          <g transform={`translate(0 ${AXIS})`}>
            {p.lanes.map((i, k) => (
              <rect key={i} x={0} y={TOP + k * ROW} width="100%" height={ROW} className={k % 2 ? 'lane-bg is-alt' : 'lane-bg'} />
            ))}
            {ticks.map((t) => (
              <line key={t.t} x1={x(t.t) + 0.5} x2={x(t.t) + 0.5} y1={0} y2={height} className={t.major ? 'tick is-major' : 'tick'} />
            ))}
            {p.splice && <SpliceMark x={x(p.splice.at)} height={height} splice={p.splice} scale={p.scale} />}
            {ghosts.map((r, k) => (
              <rect key={`g${k}`} x={x(r.start)} y={y(r.job) + 8} width={Math.max(3, x(r.end) - x(r.start))} height={ROW - 16} className="hole-ghost" />
            ))}
            {shown.map((r, k) => {
              const j = p.jobs[r.job]!
              const lit = p.lit.at.includes(r.start) && p.lit.jobs.includes(r.job)
              const top = y(r.job) + 7
              if (r.skipped) {
                return (
                  <g key={k} className={`hole-missed${r.skipped === 'dst' ? ' is-dst' : ''}${lit ? ' is-lit' : ''}`}>
                    <title>{runTitle(j, r, p.tz)}</title>
                    <rect x={x(r.start) - 5} y={top} width={10} height={ROW - 14} />
                    <path d={`M${x(r.start) - 5} ${top} l10 ${ROW - 14} M${x(r.start) + 5} ${top} l-10 ${ROW - 14}`} />
                  </g>
                )
              }
              const w = Math.max(3, x(Math.min(r.end, p.to)) - x(Math.max(r.start, p.from)))
              const ringed = r.dst?.effect === 'twice' || r.dst?.effect === 'moved'
              const x0 = x(Math.max(r.start, p.from))
              return (
                <g key={k} className={`hole${lit ? ' is-lit' : ''}`}>
                  <title>{runTitle(j, r, p.tz)}</title>
                  <rect x={x0} y={top} width={w} height={ROW - 14} rx={1.5} />
                  {ringed && <rect x={x0 - 3} y={top - 4} width={w + 6} height={ROW - 6} rx={3} className="pencil-ring" />}
                  {r.dst?.effect === 'once' && <rect x={x0 - 3} y={top - 4} width={w + 6} height={ROW - 6} rx={3} className="ink-ring" />}
                  {r.replaced && r.end < p.to && <path d={`M${x(r.end)} ${top - 5} v${ROW - 4}`} className="pencil-cut" />}
                </g>
              )
            })}
            {held.map((h, k) => (
              <rect key={`h${k}`} x={x(Math.max(h.from, p.from))} y={y(h.job) + 7} width={Math.max(2, x(h.to) - x(Math.max(h.from, p.from)))} height={ROW - 14} className="pencil-held">
                <title>{`${p.jobs[h.job]!.name}: the last run is still going here`}</title>
              </rect>
            ))}
            {big.map((c, k) => {
              const ys = c.jobs.filter((j) => p.lanes.includes(j)).map(y)
              const top = Math.min(...ys) + 3
              const bottom = Math.max(...ys) + ROW - 3
              // When the roll is tight, count only every other chord so the circles stay apart.
              const counted = k === 0 || x(c.at) - x(big[k - 1]!.at) >= 22 || k % 2 === 0
              return (
                <g key={c.at} className="chord">
                  <title>{`${c.jobs.length} jobs start at ${clock(wallAt(c.at, p.tz))}`}</title>
                  <path d={`M${x(c.at) - 7} ${STRIP / 2 + (counted ? 9 : 0)} V${top} h-4 V${bottom} h4`} />
                  {counted && (
                    <>
                      <circle cx={x(c.at) - 7} cy={STRIP / 2 - 1} r={9} />
                      <text x={x(c.at) - 7} y={STRIP / 2 + 3} textAnchor="middle">
                        {c.jobs.length}
                      </text>
                    </>
                  )}
                </g>
              )
            })}
          </g>
          <g className="axis">
            {ticks
              .filter((t) => t.major && x(t.t) + 40 <= width)
              .filter((_, k) => k % (p.scale < 30 ? 3 : p.scale < 48 ? 2 : 1) === 0)
              .map((t) => (
                <text key={t.t} x={x(t.t) + 4} y={18}>
                  {t.text}
                </text>
              ))}
          </g>
        </svg>
      </div>
    </div>
  )
}

function SpliceMark({ x, height, splice, scale }: { x: number; height: number; splice: Splice; scale: number }) {
  // Spring: an hour of paper cut out, the edges taped together. Autumn: an hour pasted in twice.
  const pasted = splice.kind === 'overlap' ? scale : 0
  return (
    <g className={`splice is-${splice.kind}`}>
      {pasted > 0 && <rect x={x} y={0} width={pasted} height={height} className="splice-pasted" />}
      <rect x={x - 4} y={0} width={8} height={height} className="splice-tape" />
      <path className="splice-cut" d={`M${x} 0 ${Array.from({ length: Math.ceil(height / 8) }, (_, k) => `L${x + (k % 2 ? 3 : -3)} ${(k + 1) * 8}`).join(' ')}`} />
    </g>
  )
}

export function durationText(j: Job): string {
  return j.minutes ? minutes(j.minutes) : 'unknown'
}
