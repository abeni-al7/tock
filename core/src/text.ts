import { RUNNER_NAMES } from './sources.ts'
import type { Report, Verdict } from './report.ts'
import { minutes, plural, when } from './format.ts'

export const VERDICT_TEXT: Record<Verdict, string> = {
  broken: 'Some jobs never run',
  dst: 'The clock change breaks a job',
  overlap: 'A job runs over itself',
  pileup: 'Jobs pile up',
  surprise: 'Runs differ from what was meant',
  note: 'Fine',
  fine: 'Fine',
}

/** Findings mark code with backticks for markdown and the page; plain text drops them. */
const plain = (s: string) => s.replaceAll('`', '')

export function textReport(r: Report): string {
  const c = r.current
  const lines = [
    `${plural(r.parsed.jobs.length, 'job')} (${r.parsed.format}), week of ${when(r.week.start, r.tz).slice(0, -6)} in ${r.tz}`,
    `Verdict: ${VERDICT_TEXT[r.verdict]}`,
    `Busiest minute: ${c.peak.starting} starting at ${when(c.peak.startingAt, r.tz)}; at most ${c.peak.running} running at once.`,
    '',
  ]
  for (const f of c.findings) {
    lines.push(plain(`[${f.severity}] ${f.title}`), plain(`  ${f.detail}`), plain(`  Fix: ${f.fix}`), '')
  }
  if (r.fix) {
    lines.push('Suggested schedule:')
    for (const ch of r.fix.changes) {
      const j = r.parsed.jobs[ch.job]!
      lines.push(`  ${j.name}: ${ch.from}  ->  ${ch.to}`, `    ${ch.why}`)
    }
    lines.push(`  Busiest minute after: ${r.fix.peak.starting} starting; at most ${r.fix.peak.running} running at once.`, '')
  }
  return lines.join('\n')
}

export function markdownReport(r: Report): string {
  const c = r.current
  const out = [`### Tock: ${VERDICT_TEXT[r.verdict]}`, '', `${plural(r.parsed.jobs.length, 'job')}, busiest minute ${c.peak.starting} starting, ${c.peak.running} running at once.`, '']
  if (c.findings.length) {
    out.push('| | Finding | Fix |', '| --- | --- | --- |')
    for (const f of c.findings) out.push(`| ${f.severity} | **${f.title}**. ${f.detail.replace(/\|/g, '\\|')} | ${f.fix.replace(/\|/g, '\\|')} |`)
    out.push('')
  }
  if (r.fix) {
    out.push('| Job | Now | Suggested |', '| --- | --- | --- |')
    for (const ch of r.fix.changes) out.push(`| ${r.parsed.jobs[ch.job]!.name} | \`${ch.from}\` | \`${ch.to}\` |`)
  }
  return out.join('\n')
}

export function jobLine(r: Report, i: number): string {
  const j = r.parsed.jobs[i]!
  return `${j.name}: ${j.schedule} (${RUNNER_NAMES[j.runner]}, ${j.tz}${j.minutes ? `, takes ${minutes(j.minutes)}` : ''})`
}
