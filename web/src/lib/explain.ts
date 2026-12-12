// The Explain prompt. It carries job names, schedules, zones, schedulers and
// run times, the busiest minute, the findings numbered so the answer can cite
// them, and the suggested changes. Commands never leave the tab.

import { RUNNER_NAMES, VERDICT_TEXT, minutes, when, type Report } from '@tock/core'

export function buildPrompt(r: Report): string {
  const c = r.current
  const lines = [
    'You are helping an engineer understand a set of scheduled jobs (cron, Kubernetes CronJobs or GitHub Actions).',
    `Jobs (week of ${when(r.week.start, r.tz).slice(0, -6)}, shown in ${r.tz}):`,
    ...r.parsed.jobs.map((j, i) => `J${i + 1} ${j.name}: "${j.schedule}" in ${j.tz} on ${RUNNER_NAMES[j.runner]}, overlap policy ${j.policy}, ${j.minutes ? `takes about ${minutes(j.minutes)}` : 'run time unknown'}`),
    '',
    `Busiest minute: ${c.peak.starting} jobs start at ${when(c.peak.startingAt, r.tz)}; at most ${c.peak.running} run at once.`,
    `Verdict: ${VERDICT_TEXT[r.verdict]}.`,
    'Findings:',
  ]
  c.findings.forEach((f, i) => lines.push(`F${i + 1} (${f.severity}): ${f.title}. ${f.detail}`))
  if (r.fix) {
    lines.push('', 'Suggested changes (only start minutes, and hours inside the clock change, move):')
    for (const ch of r.fix.changes) lines.push(`${r.parsed.jobs[ch.job]!.name}: "${ch.from}" -> "${ch.to}". ${ch.why}`)
    lines.push(`After the changes: ${r.fix.peak.starting} start in the busiest minute, at most ${r.fix.peak.running} run at once.`)
  }
  lines.push(
    '',
    'In plain English, under 180 words:',
    '1. What will actually happen with this schedule, citing findings as [F1], [F2].',
    '2. What the suggested changes do and anything to check before shipping them (for example jobs that must run in order, or a job that is not safe to run twice).',
    'Cite only findings that exist. Do not invent numbers or jobs. No headings, no bold.',
  )
  return lines.join('\n')
}

/** Findings the answer cites, split into ones that exist and ones that do not. */
export function citations(text: string, count: number): { known: number[]; unknown: number[] } {
  const seen = new Set<number>()
  for (const m of text.matchAll(/\bF(\d{1,3})\b/g)) seen.add(Number(m[1]))
  const all = [...seen].sort((a, b) => a - b)
  return { known: all.filter((n) => n >= 1 && n <= count), unknown: all.filter((n) => n < 1 || n > count) }
}
