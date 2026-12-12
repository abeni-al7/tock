import { Check, Copy, Link2, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { Report, SharedCase } from '@tock/core'
import { buildPrompt, citations } from '../lib/explain.ts'
import { GeminiError, generate, loadKey, saveKey } from '../lib/gemini.ts'
import { canDelete, linkFor, remove, share } from '../lib/share.ts'
import { useCopied } from './useCopied.ts'

const expiry = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

interface ShareProps {
  makeDoc: (title: string) => SharedCase
  sharedId: string | null
}

export function SharePanel({ makeDoc, sharedId }: ShareProps) {
  const id = useId()
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [made, setMade] = useState<{ id: string; expiresAt: string } | null>(null)
  const { copied, copy } = useCopied()
  const link = made?.id ?? sharedId

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      setMade(await share(makeDoc(title)))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const del = async () => {
    if (!link) return
    setBusy(true)
    setError('')
    try {
      await remove(link)
      setMade(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="tab-body">
      {link ? (
        <>
          <p>Anyone with this link can open these jobs and replay the week{made ? ` until ${expiry(made.expiresAt)}` : ''}. Credentials in commands were removed before it left this tab.</p>
          <div className="inline-row">
            <input className="mono-input" readOnly value={linkFor(link)} aria-label="Shared link" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn-ink" onClick={() => copy(linkFor(link))}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          {canDelete(link) && (
            <button type="button" className="btn btn-quiet" onClick={del} disabled={busy}>
              <Trash2 size={16} aria-hidden="true" />
              Delete link
            </button>
          )}
        </>
      ) : (
        <>
          <p>A link holds the jobs only: names, schedules, zones, schedulers, run times and commands with passwords, tokens and keys removed. Environment lines and the rest of the file stay here. Whoever opens it replays the analysis. Links last 30 days and you can delete yours sooner.</p>
          <label htmlFor={`${id}-title`} className="field-label">
            Title, optional
          </label>
          <input id={`${id}-title`} className="text-input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="db-1 crontab before the migration" />
          <button type="button" className="btn btn-ink" onClick={run} disabled={busy}>
            <Link2 size={16} aria-hidden="true" />
            {busy ? 'Making the link' : 'Make a link'}
          </button>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function ExplainPanel({ report, onFinding }: { report: Report; onFinding: (n: number) => void }) {
  const id = useId()
  const initial = loadKey()
  const [key, setKey] = useState(initial.key)
  const [remember, setRemember] = useState(initial.remembered)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  const count = report.current.findings.length
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    abort.current?.abort()
    setText('')
    setError('')
  }, [report])

  const run = async () => {
    saveKey(key.trim(), remember)
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setBusy(true)
    setError('')
    setText('')
    try {
      await generate(key.trim(), buildPrompt(report), setText, ctl.signal)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setError(e instanceof GeminiError ? e.message : 'Gemini could not answer. Try again.')
    } finally {
      if (abort.current === ctl) setBusy(false)
    }
  }

  const cited = citations(text, count)
  return (
    <div className="tab-body">
      <p>Gemini explains the result in plain words, with your own key. It gets job names, schedules, zones and run times, the findings and the suggested changes. Commands are never sent.</p>
      <label htmlFor={`${id}-k`} className="field-label">
        Gemini API key
      </label>
      <input id={`${id}-k`} className="text-input" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste a key from Google AI Studio" />
      <label className="check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Remember the key on this device
      </label>
      <button type="button" className="btn btn-ink" onClick={run} disabled={busy || !key.trim()}>
        {busy ? 'Explaining' : 'Explain this schedule'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {text && (
        <div className="answer" aria-live="polite">
          {text.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{linkFindings(para, count, onFinding)}</p>
          ))}
          {!busy && (
            <p className="cites">
              {cited.known.length ? `Cites ${cited.known.map((n) => `F${n}`).join(', ')}.` : 'Cites no findings.'}
              {cited.unknown.length > 0 && <strong> Also cites {cited.unknown.map((n) => `F${n}`).join(', ')}, which do not exist: read those lines with care.</strong>}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function linkFindings(text: string, count: number, onFinding: (n: number) => void) {
  return text.split(/(\[?F\d{1,3}\]?)/g).map((p, i) => {
    const m = /^\[?F(\d{1,3})\]?$/.exec(p)
    if (!m) return p
    const n = Number(m[1])
    return n >= 1 && n <= count ? (
      <button key={i} type="button" className="cite" onClick={() => onFinding(n)}>
        F{n}
      </button>
    ) : (
      <span key={i} className="cite cite-bad">
        F{n}
      </span>
    )
  })
}
