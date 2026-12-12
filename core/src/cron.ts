// Parses five-field cron expressions the way Vixie cron and its descendants
// (cronie, Debian cron) and robfig/cron (Kubernetes) read them.

export interface Field {
  /** Allowed values, sorted. */
  values: number[]
  /** The field text starts with "*": cron treats it as unrestricted for the day-of-month/day-of-week rule. */
  star: boolean
  text: string
}

export interface Cron {
  minute: Field
  hour: Field
  dom: Field
  month: Field
  dow: Field
  /** The expression as written, macros included. */
  source: string
}

export class CronError extends Error {
  field: string | null

  constructor(message: string, field: string | null = null) {
    super(message)
    this.field = field
  }
}

const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

interface Spec {
  name: string
  min: number
  max: number
  names?: string[]
  /** Value the names start at (1 for months, 0 for days). */
  nameBase?: number
}

const SPECS: Spec[] = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day of month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12, names: MONTHS, nameBase: 1 },
  // 7 is Sunday too; it is folded to 0 below.
  { name: 'day of week', min: 0, max: 7, names: DAYS, nameBase: 0 },
]

function value(text: string, spec: Spec): number {
  const lower = text.toLowerCase()
  if (spec.names) {
    const i = spec.names.indexOf(lower)
    if (i >= 0) return i + spec.nameBase!
  }
  if (!/^\d+$/.test(text)) throw new CronError(`“${text}” is not a valid ${spec.name}`, spec.name)
  const n = Number(text)
  if (n < spec.min || n > spec.max) throw new CronError(`${spec.name} ${n} is outside ${spec.min} to ${spec.max}`, spec.name)
  return n
}

function field(text: string, spec: Spec): Field {
  if (!text) throw new CronError(`missing ${spec.name}`, spec.name)
  if (/[LW#?]/i.test(text) && !(spec.names && /^[a-z]+$/i.test(text))) {
    throw new CronError(`“${text}”: L, W, # and ? are Quartz extensions that standard cron does not read`, spec.name)
  }
  const set = new Set<number>()
  for (const part of text.split(',')) {
    if (!part) throw new CronError(`empty item in ${spec.name} “${text}”`, spec.name)
    const [range, stepText, extra] = part.split('/')
    if (extra !== undefined) throw new CronError(`“${part}” has two steps`, spec.name)
    let step = 1
    if (stepText !== undefined) {
      if (!/^\d+$/.test(stepText) || Number(stepText) === 0) throw new CronError(`step “${stepText}” in ${spec.name} must be a positive number`, spec.name)
      step = Number(stepText)
    }
    let lo: number
    let hi: number
    if (range === '*') {
      lo = spec.min
      hi = spec.name === 'day of week' ? 6 : spec.max
    } else if (range!.includes('-')) {
      const [a, b] = range!.split('-')
      lo = value(a!, spec)
      hi = value(b!, spec)
      if (hi < lo) throw new CronError(`range “${range}” in ${spec.name} runs backwards`, spec.name)
    } else {
      lo = value(range!, spec)
      // "5/15" means 5, 20, 35, 50 in Vixie cron and robfig/cron alike.
      hi = stepText !== undefined ? (spec.name === 'day of week' ? 6 : spec.max) : lo
    }
    for (let v = lo; v <= hi; v += step) set.add(spec.name === 'day of week' && v === 7 ? 0 : v)
  }
  return { values: [...set].sort((a, b) => a - b), star: text.startsWith('*'), text }
}

export function parseCron(source: string): Cron {
  const trimmed = source.trim()
  if (trimmed.toLowerCase() === '@reboot') throw new CronError('@reboot runs at start-up, not on a schedule')
  const expanded = trimmed.startsWith('@') ? MACROS[trimmed.toLowerCase()] : trimmed
  if (!expanded) throw new CronError(`unknown macro ${trimmed}`)
  const parts = expanded.split(/\s+/)
  if (parts.length !== 5) throw new CronError(`a schedule has five fields (minute hour day month weekday); this one has ${parts.length}`)
  const [minute, hour, dom, month, dow] = parts.map((p, i) => field(p, SPECS[i]!)) as [Field, Field, Field, Field, Field]
  return { minute, hour, dom, month, dow, source: trimmed }
}

export interface Wall {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  /** 0 is Sunday. */
  weekday: number
}

/** Whether a wall-clock minute matches. Day of month and day of week combine with OR when both are restricted (neither starts with "*"), else AND. */
export function matches(c: Cron, w: Wall): boolean {
  if (!c.minute.values.includes(w.minute) || !c.hour.values.includes(w.hour) || !c.month.values.includes(w.month)) return false
  const dom = c.dom.values.includes(w.day)
  const dow = c.dow.values.includes(w.weekday)
  if (c.dom.star || c.dow.star) return dom && dow
  return dom || dow
}

/** Fixed-time jobs (neither minute nor hour starts with "*") are the ones Vixie cron treats specially around DST. */
export function isFixedTime(c: Cron): boolean {
  return !c.minute.star && !c.hour.star
}
