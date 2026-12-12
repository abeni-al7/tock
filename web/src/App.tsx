import { ChevronDown, FileText, Link2, Sparkles } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { EXAMPLES, analyze, toShared, type Finding } from '@tock/core'
import { ClockChanges } from './components/ClockChanges.tsx'
import { FixPanel } from './components/Fix.tsx'
import { JobList } from './components/JobList.tsx'
import { ExplainPanel, SharePanel } from './components/Panels.tsx'
import { Schedules } from './components/Schedules.tsx'
import { Findings, VerdictBand } from './components/Verdict.tsx'
import { BlankWeek, Week } from './components/Week.tsx'
import { dayEdges, dayOf } from './lib/view.ts'
import { load, sharedIdFromPath } from './lib/share.ts'

const FIRST = EXAMPLES[0]!

function exampleFromUrl(): string | null {
  const id = new URLSearchParams(location.search).get('e')
  return EXAMPLES.some((e) => e.id === id) ? id : null
}

export function App() {
  const startId = exampleFromUrl() ?? (sharedIdFromPath(location.pathname) ? null : FIRST.id)
  const start = EXAMPLES.find((e) => e.id === startId)
  const [text, setText] = useState(start?.text ?? '')
  const [tz, setTz] = useState(start?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC')
  const [takes, setTakes] = useState<Record<string, number>>({})
  const [exampleId, setExampleId] = useState<string | null>(startId)
  const [which, setWhich] = useState<'current' | 'fix'>('current')
  const [dayPick, setDayPick] = useState<number | null>(null)
  const [lit, setLit] = useState<{ jobs: number[]; at: number[] }>({ jobs: [], at: [] })
  const [litFinding, setLitFinding] = useState<number | null>(null)
  const [tab, setTab] = useState<'share' | 'explain'>('share')
  const [menu, setMenu] = useState(false)
  const [sharedId] = useState(() => sharedIdFromPath(location.pathname))
  const [loadError, setLoadError] = useState('')
  const [now] = useState(() => Date.now())
  const tabsRef = useRef<HTMLElement>(null)

  // Typing stays responsive: the analysis follows the text a beat behind.
  const deferredText = useDeferredValue(text)
  const deferredTz = useDeferredValue(tz)
  const report = useMemo(() => analyze({ text: deferredText, tz: deferredTz, minutes: takes, now }), [deferredText, deferredTz, takes, now])
  const showFix = which === 'fix' && !!report.fix
  const plan = showFix ? report.fix! : report.current
  const edges = useMemo(() => dayEdges(report), [report])
  const day = dayPick ?? dayOf(edges, report.current.peak.startingAt)

  useEffect(() => {
    if (!sharedId) return
    load(sharedId)
      .then(({ doc }) => {
        setText(doc.text)
        setTz(doc.tz)
        setExampleId(null)
      })
      .catch((e: Error) => setLoadError(e.message))
  }, [sharedId])

  useEffect(() => {
    if (!menu) return
    const close = (e: MouseEvent) => !(e.target as Element).closest('.menu-wrap') && setMenu(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [menu])

  const edited = (f: () => void) => {
    f()
    setLit({ jobs: [], at: [] })
    setLitFinding(null)
    if (exampleId) {
      setExampleId(null)
      history.replaceState(null, '', '/')
    }
  }

  const openExample = (id: string) => {
    const e = EXAMPLES.find((x) => x.id === id)!
    setText(e.text)
    setTz(e.tz)
    setTakes({})
    setExampleId(id)
    setWhich('current')
    setDayPick(null)
    setLit({ jobs: [], at: [] })
    setLitFinding(null)
    setMenu(false)
    history.replaceState(null, '', `/?e=${id}`)
  }

  const showFinding = useCallback(
    (f: Finding) => {
      const n = report.current.findings.indexOf(f) + 1
      setWhich('current')
      setLit({ jobs: f.jobs, at: f.at })
      setLitFinding(n)
      const first = f.at[0]!
      const inWeek = first >= edges[0]! && first < edges[7]!
      if (inWeek) setDayPick(dayOf(edges, first))
      document.getElementById(inWeek ? 'roll' : 'clock-changes')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    [report, edges],
  )

  const citeFinding = useCallback((n: number) => {
    setLitFinding(n)
    document.getElementById(`finding-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  const showLane = (i: number) => {
    setLit({ jobs: [i], at: [] })
    document.getElementById('roll')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const openTab = (t: 'share' | 'explain') => {
    setTab(t)
    tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const example = EXAMPLES.find((e) => e.id === exampleId)
  const blank = report.parsed.jobs.length === 0

  return (
    <div className="app">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Tock home">
          <svg width="28" height="22" viewBox="0 0 28 22" aria-hidden="true">
            <rect x="0.5" y="0.5" width="27" height="21" fill="none" stroke="currentColor" />
            <rect x="4" y="4" width="8" height="3" fill="currentColor" />
            <rect x="9" y="9.5" width="13" height="3" fill="currentColor" />
            <rect x="4" y="15" width="5" height="3" fill="currentColor" />
            <rect x="15" y="15" width="8" height="3" fill="currentColor" />
          </svg>
          Tock
        </a>
        <p className="tagline">See your scheduled jobs on a real week</p>
        <nav className="topbar-actions" aria-label="Page actions">
          <div className="menu-wrap">
            <button type="button" className="btn btn-bar" aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu((m) => !m)}>
              Examples <ChevronDown size={16} aria-hidden="true" />
            </button>
            {menu && (
              <ul className="menu" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
                {EXAMPLES.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => openExample(e.id)} autoFocus={e.id === FIRST.id}>
                      <strong>{e.title}</strong>
                      <span>{e.story}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button type="button" className="btn btn-bar" onClick={() => openTab('share')}>
            <Link2 size={16} aria-hidden="true" /> Share
          </button>
          <button type="button" className="btn btn-bar" onClick={() => openTab('explain')}>
            <Sparkles size={16} aria-hidden="true" /> Explain
          </button>
        </nav>
      </header>

      <main className="work">
        {loadError && (
          <p className="form-error page-error" role="alert">
            {loadError}
          </p>
        )}
        <div className="col-left">
          <Schedules text={text} tz={tz} parsed={report.parsed} onText={(v) => edited(() => setText(v))} onTz={(v) => edited(() => setTz(v))} />
          {example && (
            <p className="example-story">
              <FileText size={14} aria-hidden="true" /> Example with made-up paths: {example.story}
            </p>
          )}
          <JobList
            report={report}
            plan={plan}
            showFix={showFix}
            takes={takes}
            onTakes={(id, m) =>
              setTakes((t) => {
                const next = { ...t }
                if (m === null || !(m > 0)) delete next[id]
                else next[id] = m
                return next
              })
            }
            onLane={showLane}
          />
          <section className="panel tabs" ref={tabsRef} aria-label="Share and explain">
            <div className="tablist" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'share'} className={tab === 'share' ? 'is-on' : ''} onClick={() => setTab('share')}>
                Share
              </button>
              <button type="button" role="tab" aria-selected={tab === 'explain'} className={tab === 'explain' ? 'is-on' : ''} onClick={() => setTab('explain')}>
                Explain
              </button>
            </div>
            {tab === 'share' ? <SharePanel sharedId={sharedId} makeDoc={(title) => toShared(report, title)} /> : <ExplainPanel report={report} onFinding={citeFinding} />}
          </section>
        </div>
        <div className="col-right">
          {blank ? (
            <>
              <section className="verdict is-blank" aria-labelledby="verdict-h">
                <div className="verdict-word">
                  <h2 id="verdict-h">No jobs read yet</h2>
                  <p>Paste a crontab, CronJobs or workflows and the roll is cut for the week.</p>
                </div>
              </section>
              <BlankWeek />
            </>
          ) : (
            <>
              <VerdictBand report={report} />
              <Week report={report} plan={plan} which={showFix ? 'fix' : 'current'} onWhich={setWhich} day={day} onDay={setDayPick} lit={showFix ? { jobs: lit.jobs, at: [] } : lit} />
              <Findings report={report} highlight={litFinding} onShow={showFinding} />
              <ClockChanges report={report} plan={plan} pencil={showFix ? 'blue' : 'red'} lit={showFix ? { jobs: [], at: [] } : lit} />
              <FixPanel
                report={report}
                onReplay={() => {
                  setWhich('fix')
                  document.getElementById('roll')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              />
            </>
          )}
        </div>
      </main>
      <footer className="footer">
        <p>Tock reads five-field cron as Vixie cron, cronie, Kubernetes (robfig/cron) and GitHub Actions do, with each one’s rule for the clock change. Time zones come from this browser. Schedules stay in this tab unless you share or explain them.</p>
      </footer>
    </div>
  )
}
