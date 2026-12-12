#!/usr/bin/env node
// tock check <file|-> [--tz Europe/Berlin] [--format text|markdown|json] [--fail-on broken|dst|overlap|pileup|surprise]

import { readFileSync } from 'node:fs'
import { analyze } from './report.ts'
import { SEVERITY_ORDER, type Severity } from './findings.ts'
import { markdownReport, textReport } from './text.ts'

function usage(code: number): never {
  process.stderr.write('usage: tock check <file|-> [--tz ZONE] [--format text|markdown|json] [--fail-on broken|dst|overlap|pileup|surprise]\n')
  process.exit(code)
}

const args = process.argv.slice(2)
if (args[0] !== 'check' || !args[1]) usage(2)
const opt = (name: string) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const tz = opt('--tz') ?? process.env.TZ ?? 'UTC'
const format = opt('--format') ?? 'text'
const failOn = (opt('--fail-on') ?? 'dst') as Severity
if (!SEVERITY_ORDER.includes(failOn)) usage(2)

const text = readFileSync(args[1] === '-' ? 0 : args[1], 'utf8')
const r = analyze({ text, tz })
if (format === 'json') {
  process.stdout.write(JSON.stringify({ verdict: r.verdict, findings: r.current.findings, changes: r.fix?.changes ?? [] }, null, 2) + '\n')
} else {
  process.stdout.write((format === 'markdown' ? markdownReport(r) : textReport(r)) + '\n')
}
const worst = SEVERITY_ORDER.indexOf(failOn)
process.exit(r.current.findings.some((f) => SEVERITY_ORDER.indexOf(f.severity) <= worst && f.severity !== 'note') ? 1 : 0)
