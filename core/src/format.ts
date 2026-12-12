import type { Wall } from './cron.ts'
import { wallAt } from './zone.ts'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const pad = (n: number) => String(n).padStart(2, '0')

export function clock(w: Wall): string {
  return `${pad(w.hour)}:${pad(w.minute)}`
}

export function dayDate(w: Wall): string {
  return `${DAYS[w.weekday]} ${w.day} ${MONTHS[w.month - 1]}`
}

/** "Sun 29 Mar 03:00" in a zone. */
export function when(ms: number, tz: string): string {
  const w = wallAt(ms, tz)
  return `${dayDate(w)} ${clock(w)}`
}

export function minutes(n: number): string {
  if (n < 60) return `${n} min`
  const h = Math.floor(n / 60)
  const m = n % 60
  if (h >= 48 && m === 0 && h % 24 === 0) return `${h / 24} days`
  return m ? `${h} h ${m} min` : `${h} h`
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

export function listNames(names: string[], max = 4): string {
  if (names.length <= max) return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '')
  return `${names.slice(0, max).join(', ')} and ${names.length - max} more`
}
