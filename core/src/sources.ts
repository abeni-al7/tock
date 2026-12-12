// Reads schedules from a crontab, Kubernetes CronJob manifests or GitHub Actions
// workflows into one list of jobs. Nothing else from the input is kept.

import { parseAllDocuments } from 'yaml'
import { CronError, parseCron, type Cron } from './cron.ts'
import { isZone } from './zone.ts'
import { redactCommand } from './redact.ts'

/** Which scheduler runs the job decides how it treats daylight saving time. */
export type Runner = 'cron' | 'kubernetes' | 'github'

export const RUNNER_NAMES: Record<Runner, string> = {
  cron: 'cron (Vixie, cronie)',
  kubernetes: 'Kubernetes CronJob',
  github: 'GitHub Actions',
}

/** Allow starts a run even if the last one is still going; Forbid skips it; Replace stops the old one. */
export type Policy = 'Allow' | 'Forbid' | 'Replace'

export interface Job {
  id: string
  name: string
  schedule: string
  cron: Cron
  tz: string
  runner: Runner
  policy: Policy
  /** Typical run time in minutes, when known. */
  minutes: number | null
  /** The command or image, credentials removed. */
  command: string
  /** 1-based line in the input, for pointing back at it. */
  line: number
}

export interface Problem {
  line: number
  text: string
  message: string
}

export interface Parsed {
  format: 'crontab' | 'kubernetes' | 'github' | 'empty'
  jobs: Job[]
  problems: Problem[]
}

const DURATION = /^(\d+(?:\.\d+)?)\s*(s|sec|m|min|h|hr)?$/i

/** "45m", "1.5h", "90s" or a bare number of minutes. */
export function parseMinutes(text: string): number | null {
  const m = DURATION.exec(text.trim())
  if (!m) return null
  const n = Number(m[1])
  const unit = (m[2] ?? 'm').toLowerCase()
  const minutes = unit.startsWith('h') ? n * 60 : unit.startsWith('s') ? n / 60 : n
  return minutes > 0 && minutes <= 7 * 24 * 60 ? Math.max(1, Math.round(minutes)) : null
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'job'
}

/** A readable name from a command: the script or program it runs. */
function nameFromCommand(command: string): string {
  const words = command.replace(/^\s*(cd\s+\S+\s*(&&|;)\s*)/, '').split(/\s+/).filter((w) => !/^[A-Z_][A-Z0-9_]*=/.test(w))
  const skip = new Set(['sudo', 'nice', 'ionice', 'timeout', 'flock', '-n', '-x', '-c', 'bash', 'sh', '/bin/sh', '/bin/bash', 'python', 'python3', 'node', 'php', 'ruby', 'exec', 'run-parts'])
  for (const w of words) {
    if (skip.has(w) || w.startsWith('-') || /^\d+$/.test(w) || w.endsWith('.lock')) continue
    const parts = w.split('/').filter(Boolean)
    const base = (parts.pop() ?? w).replace(/\.(sh|py|js|rb|php)$/, '')
    // "run.sh" says less than the folder it lives in.
    if (GENERIC.has(base) && parts.length) return parts.pop()!
    return base
  }
  return 'job'
}

function unique(jobs: Job[]): Job[] {
  const seen = new Map<string, number>()
  for (const j of jobs) {
    const n = (seen.get(j.id) ?? 0) + 1
    seen.set(j.id, n)
    if (n > 1) {
      j.id = `${j.id}-${n}`
      j.name = `${j.name} (${n})`
    }
  }
  return jobs
}

const GENERIC = new Set(['run', 'main', 'index', 'start', 'job', 'task', 'cron', 'script', 'go', 'do', 'exec', 'manage', 'cli'])

// ---- crontab

const USERS = /^(root|www-data|nobody|postgres|ubuntu|admin|daemon|[a-z_][a-z0-9_-]{0,15})$/

function crontab(input: string, defaultTz: string): Parsed {
  const jobs: Job[] = []
  const problems: Problem[] = []
  let tz = defaultTz
  let pendingName: string | null = null
  let pendingMinutes: number | null = null
  let pendingRunner: Runner | null = null
  let pendingPolicy: Policy | null = null
  const lines = input.split(/\r?\n/)
  // A system crontab (/etc/crontab, /etc/cron.d) has a user name before the command.
  const system = lines.some((l) => /^\s*(\S+\s+){5}(root|www-data)\s+\S/.test(l))
  lines.forEach((raw, i) => {
    const line = i + 1
    const text = raw.trim()
    if (!text) return
    if (text.startsWith('#')) {
      // "# name: nightly backup" and "# takes: 40m" describe the next job.
      const name = /^#\s*name:\s*(.+)$/i.exec(text)
      const takes = /^#\s*(?:takes|duration):\s*(.+)$/i.exec(text)
      // "# runner: kubernetes" and "# policy: Forbid" say who runs it and what happens on overlap.
      const runner = /^#\s*runner:\s*(cron|kubernetes|github)\s*$/i.exec(text)
      const policy = /^#\s*policy:\s*(allow|forbid|replace)\s*$/i.exec(text)
      if (name) pendingName = name[1]!.trim().slice(0, 80)
      if (takes) pendingMinutes = parseMinutes(takes[1]!)
      if (runner) pendingRunner = runner[1]!.toLowerCase() as Runner
      if (policy) pendingPolicy = (policy[1]![0]!.toUpperCase() + policy[1]!.slice(1).toLowerCase()) as Policy
      return
    }
    const env = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(text)
    if (env) {
      const [, key, value] = env
      if (key === 'CRON_TZ' || key === 'TZ') {
        const v = value!.replace(/^["']|["']$/g, '').trim()
        if (isZone(v)) tz = v
        else problems.push({ line, text: `${key}=${v}`, message: `${v} is not a time zone this browser knows` })
      }
      return
    }
    const fields = text.split(/\s+/)
    const macro = fields[0]!.startsWith('@')
    const n = macro ? 1 : 5
    const schedule = fields.slice(0, n).join(' ')
    let rest = fields.slice(n)
    if (system && rest.length > 1 && USERS.test(rest[0]!)) rest = rest.slice(1)
    const command = rest.join(' ')
    try {
      if (!command) throw new CronError('no command after the schedule')
      const cron = parseCron(schedule)
      const name = pendingName ?? nameFromCommand(command)
      jobs.push({
        id: slug(name),
        name,
        schedule,
        cron,
        tz: pendingRunner === 'github' ? 'UTC' : tz,
        runner: pendingRunner ?? 'cron',
        // cron itself never waits for the last run; flock -n is the usual guard.
        policy: pendingPolicy ?? (/\bflock\b[^|;&]*\s-n\b|\bflock\s+-n\b|\bflock\s+--nonblock\b/.test(command) ? 'Forbid' : 'Allow'),
        minutes: pendingMinutes,
        command: redactCommand(command),
        line,
      })
    } catch (e) {
      problems.push({ line, text: redactCommand(text).slice(0, 120), message: e instanceof Error ? e.message : String(e) })
    }
    pendingName = null
    pendingMinutes = null
    pendingRunner = null
    pendingPolicy = null
  })
  return { format: 'crontab', jobs: unique(jobs), problems }
}

// ---- YAML: Kubernetes CronJobs and GitHub Actions workflows

function lineOf(input: string, offset: number | undefined): number {
  if (offset === undefined) return 1
  return input.slice(0, offset).split('\n').length
}

type Node = Record<string, unknown>
const obj = (v: unknown): Node | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Node) : null)

function yamlJobs(input: string, defaultTz: string): Parsed {
  const jobs: Job[] = []
  const problems: Problem[] = []
  let format: Parsed['format'] = 'empty'
  const docs = parseAllDocuments(input, { prettyErrors: false, uniqueKeys: false })
  for (const doc of Array.isArray(docs) ? docs : [docs]) {
    const line = lineOf(input, doc.range?.[0])
    for (const err of doc.errors) {
      problems.push({ line: lineOf(input, err.pos?.[0]), text: '', message: err.message.split('\n')[0]! })
    }
    const root = obj(doc.toJS({ maxAliasCount: 50 }))
    if (!root) continue
    if (root.kind === 'CronJob') {
      format = 'kubernetes'
      const meta = obj(root.metadata) ?? {}
      const spec = obj(root.spec) ?? {}
      const name = String(meta.name ?? 'cronjob')
      const annotations = obj(meta.annotations) ?? {}
      const schedule = String(spec.schedule ?? '')
      const tz = spec.timeZone ? String(spec.timeZone) : defaultTz
      const policy = (['Allow', 'Forbid', 'Replace'] as const).find((p) => p === spec.concurrencyPolicy) ?? 'Allow'
      const containers = (obj(obj(obj(obj(spec.jobTemplate)?.spec)?.template)?.spec)?.containers ?? []) as Node[]
      const c = obj(containers[0])
      const command = c ? [c.image, ...((c.command as unknown[]) ?? []), ...((c.args as unknown[]) ?? [])].filter(Boolean).join(' ') : ''
      const scheduleLine = line + Math.max(0, input.slice(doc.range?.[0] ?? 0).split('\n').findIndex((l) => /^\s*schedule:/.test(l)))
      try {
        if (spec.timeZone && !isZone(tz)) throw new CronError(`timeZone ${tz} is not a time zone this browser knows`)
        if (/^\s*(CRON_)?TZ=/.test(schedule)) throw new CronError('Kubernetes rejects CRON_TZ or TZ inside schedule; use spec.timeZone')
        jobs.push({
          id: slug(name),
          name,
          schedule,
          cron: parseCron(schedule),
          tz,
          runner: 'kubernetes',
          policy,
          minutes: annotations['tock/takes'] ? parseMinutes(String(annotations['tock/takes'])) : null,
          command: redactCommand(command),
          line: scheduleLine,
        })
      } catch (e) {
        problems.push({ line: scheduleLine, text: `${name}: ${schedule}`, message: e instanceof Error ? e.message : String(e) })
      }
      continue
    }
    const on = obj(root.on) ?? obj(root.true) // YAML 1.1 reads a bare `on:` key as true
    const schedules = on?.schedule
    if (Array.isArray(schedules)) {
      format = 'github'
      const workflow = String(root.name ?? 'workflow')
      const group = obj(root.concurrency) ?? (typeof root.concurrency === 'string' ? { group: root.concurrency } : null)
      schedules.forEach((s, i) => {
        const schedule = String(obj(s)?.cron ?? '')
        const name = schedules.length > 1 ? `${workflow} ${i + 1}` : workflow
        const scheduleLine = line + Math.max(0, input.slice(doc.range?.[0] ?? 0).split('\n').findIndex((l, k, all) => /cron:/.test(l) && all.slice(0, k).filter((x) => /cron:/.test(x)).length === i))
        try {
          jobs.push({
            id: slug(name),
            name,
            schedule,
            cron: parseCron(schedule),
            // GitHub runs schedules in UTC, whatever the repository's zone.
            tz: 'UTC',
            runner: 'github',
            policy: group ? (group['cancel-in-progress'] === true ? 'Replace' : 'Forbid') : 'Allow',
            minutes: null,
            command: '',
            line: scheduleLine,
          })
        } catch (e) {
          problems.push({ line: scheduleLine, text: `${name}: ${schedule}`, message: e instanceof Error ? e.message : String(e) })
        }
      })
    }
  }
  return { format, jobs: unique(jobs), problems }
}

/**
 * The jobs written back as a crontab with Tock's comments. Commands are already
 * redacted, and nothing else from the original input survives, so this is what
 * a share link stores.
 */
export function toCrontab(jobs: Job[]): string {
  const out: string[] = []
  let tz: string | null = null
  for (const j of jobs) {
    if (j.runner !== 'github' && j.tz !== tz) {
      out.push(`CRON_TZ=${j.tz}`)
      tz = j.tz
    }
    out.push(`# name: ${j.name}`)
    if (j.runner !== 'cron') out.push(`# runner: ${j.runner}`)
    if (j.policy !== 'Allow' || j.runner !== 'cron') out.push(`# policy: ${j.policy}`)
    if (j.minutes !== null) out.push(`# takes: ${j.minutes}m`)
    out.push(`${j.schedule} ${j.command.replace(/[\r\n]+/g, ' ') || 'true'}`)
  }
  return out.join('\n') + '\n'
}

export const INPUT_LIMIT = 200_000
export const JOB_LIMIT = 200

export function parseSchedules(input: string, defaultTz = 'UTC'): Parsed {
  if (!input.trim()) return { format: 'empty', jobs: [], problems: [] }
  if (input.length > INPUT_LIMIT) {
    return { format: 'empty', jobs: [], problems: [{ line: 1, text: '', message: `Input is over ${INPUT_LIMIT / 1000} kB; paste the schedules only` }] }
  }
  const yamlish = /^\s*(apiVersion|kind|on|name|jobs|metadata)\s*:/m.test(input)
  const parsed = yamlish ? yamlJobs(input, defaultTz) : crontab(input, defaultTz)
  if (parsed.jobs.length > JOB_LIMIT) {
    parsed.problems.push({ line: parsed.jobs[JOB_LIMIT]!.line, text: '', message: `Only the first ${JOB_LIMIT} jobs are read` })
    parsed.jobs = parsed.jobs.slice(0, JOB_LIMIT)
  }
  return parsed
}
