// The share format: what a link stores and what the server checks.

import { analyze, type Report } from './report.ts'
import { toCrontab } from './sources.ts'
import { isZone } from './zone.ts'
import { REDACTED } from './redact.ts'

export const SHARE_LIMITS = { title: 120, text: 20_000, jobs: 200 }

export interface SharedCase {
  v: 1
  title: string
  tz: string
  /** The jobs as a Tock crontab: redacted commands, no other input. */
  text: string
}

export function toShared(r: Report, title: string): SharedCase {
  return { v: 1, title: title.trim().slice(0, SHARE_LIMITS.title), tz: r.tz, text: toCrontab(r.parsed.jobs) }
}

const SECRET_LEFT = /\b(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*(?!<redacted>)\S/i

/** Throws a message for the reader when the document is not a valid case. */
export function checkShared(doc: unknown): SharedCase {
  const d = doc as Partial<SharedCase> | null
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('not a shared case')
  if (d.v !== 1) throw new Error('unknown version')
  if (typeof d.title !== 'string' || d.title.length > SHARE_LIMITS.title) throw new Error('title too long')
  if (typeof d.tz !== 'string' || !isZone(d.tz)) throw new Error('unknown time zone')
  if (typeof d.text !== 'string' || d.text.length > SHARE_LIMITS.text) throw new Error('schedules too long')
  if (SECRET_LEFT.test(d.text)) throw new Error('a credential is not redacted')
  return { v: 1, title: d.title, tz: d.tz, text: d.text }
}

export function replay(c: SharedCase, now?: number): Report {
  return analyze({ text: c.text, tz: c.tz, now })
}

export { REDACTED }
