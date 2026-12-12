import { useId, useMemo } from 'react'
import type { Parsed } from '@tock/core'

const FORMAT: Record<Parsed['format'], string> = {
  crontab: 'a crontab',
  kubernetes: 'Kubernetes CronJobs',
  github: 'GitHub Actions workflows',
  empty: 'nothing yet',
}

function zones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return ['UTC']
  }
}

interface Props {
  text: string
  tz: string
  parsed: Parsed
  onText: (v: string) => void
  onTz: (v: string) => void
}

export function Schedules(p: Props) {
  const id = useId()
  const all = useMemo(zones, [])
  const n = p.parsed.jobs.length
  return (
    <section className="panel schedules" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="panel-title">
        Schedules
      </h2>
      <label htmlFor={`${id}-text`} className="field-label">
        Crontab, CronJob manifests or workflow files
      </label>
      <textarea
        id={`${id}-text`}
        className="code-input"
        value={p.text}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        rows={14}
        placeholder={'# takes: 20m\n30 2 * * * /usr/local/bin/backup.sh\n*/15 * * * * /opt/app/sync'}
        onChange={(e) => p.onText(e.target.value)}
        aria-describedby={`${id}-read`}
      />
      <p id={`${id}-read`} className="hint">
        {n ? `Read ${n} ${n === 1 ? 'job' : 'jobs'} from ${FORMAT[p.parsed.format]}.` : 'Paste a crontab, CronJob YAML or a workflow with on.schedule.'} Add “# takes: 20m” above a line for its run time. Schedules stay in this tab.
      </p>
      {p.parsed.problems.length > 0 && (
        <ul className="problems" aria-label="Lines not read">
          {p.parsed.problems.slice(0, 8).map((x, i) => (
            <li key={i}>
              <span className="mono">Line {x.line}</span> {x.message}
            </li>
          ))}
        </ul>
      )}
      <label htmlFor={`${id}-tz`} className="field-label">
        Time zone for the week, and for crontab lines without CRON_TZ
      </label>
      <input id={`${id}-tz`} className="text-input mono" list={`${id}-zones`} value={p.tz} onChange={(e) => p.onTz(e.target.value)} spellCheck={false} autoComplete="off" />
      <datalist id={`${id}-zones`}>
        {all.map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
    </section>
  )
}
