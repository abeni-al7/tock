import { describe, expect, it } from 'vitest'
import {
  analyze,
  checkShared,
  CronError,
  EXAMPLES,
  expand,
  matches,
  parseCron,
  parseSchedules,
  redactCommand,
  toShared,
  type Job,
} from '../src/index.ts'

const NOW = Date.parse('2026-03-20T12:00:00Z')
const day = (iso: string) => ({ start: Date.parse(`${iso}T00:00:00Z`), end: Date.parse(`${iso}T00:00:00Z`) + 2 * 86_400_000 })
const jobsOf = (text: string, tz = 'UTC') => parseSchedules(text, tz).jobs
const utc = (ms: number) => new Date(ms).toISOString().slice(0, 16)

describe('cron expressions', () => {
  it('reads ranges, steps, lists, names and both Sundays', () => {
    const c = parseCron('5-20/5 1,13 * jan-mar mon-fri')
    expect(c.minute.values).toEqual([5, 10, 15, 20])
    expect(c.hour.values).toEqual([1, 13])
    expect(c.month.values).toEqual([1, 2, 3])
    expect(c.dow.values).toEqual([1, 2, 3, 4, 5])
    expect(parseCron('0 0 * * 7').dow.values).toEqual([0])
    expect(parseCron('7/15 * * * *').minute.values).toEqual([7, 22, 37, 52])
    expect(parseCron('@daily').source).toBe('@daily')
  })

  it('refuses what standard cron refuses, saying why', () => {
    expect(() => parseCron('0 0 * *')).toThrow(/five fields/)
    expect(() => parseCron('60 * * * *')).toThrow(/outside 0 to 59/)
    expect(() => parseCron('0 0 L * *')).toThrow(/Quartz/)
    expect(() => parseCron('0 0 * * 5-1')).toThrow(/backwards/)
    expect(() => parseCron('@reboot')).toThrow(CronError)
  })

  it('ORs the two day fields only when both are restricted', () => {
    const both = parseCron('0 0 1 * 1')
    const monday = { year: 2026, month: 3, day: 2, hour: 0, minute: 0, weekday: 1 }
    const first = { year: 2026, month: 4, day: 1, hour: 0, minute: 0, weekday: 3 }
    expect(matches(both, monday)).toBe(true)
    expect(matches(both, first)).toBe(true)
    expect(matches(parseCron('0 0 1 * *'), monday)).toBe(false)
    expect(matches(parseCron('0 0 */1 * 1'), first)).toBe(false)
  })
})

describe('sources', () => {
  it('reads a system crontab with a user column, CRON_TZ and Tock comments', () => {
    const p = parseSchedules('CRON_TZ=Europe/Berlin\n# name: Backup\n# takes: 1.5h\n30 2 * * * root /usr/local/bin/backup.sh\n*/5 * * * * root flock -n /run/x.lock /opt/sync/run.sh\n')
    expect(p.jobs.map((j) => [j.name, j.tz, j.minutes, j.policy])).toEqual([
      ['Backup', 'Europe/Berlin', 90, 'Allow'],
      ['sync', 'Europe/Berlin', null, 'Forbid'],
    ])
    expect(p.jobs[0]!.command).toBe('/usr/local/bin/backup.sh')
  })

  it('reports lines it cannot read with their line number', () => {
    const p = parseSchedules('0 0 * * * ok\n61 * * * * nope\nTZ=Mars/Olympus\n')
    expect(p.jobs).toHaveLength(1)
    expect(p.problems.map((x) => x.line)).toEqual([2, 3])
  })

  it('reads Kubernetes CronJobs and GitHub workflows, GitHub always in UTC', () => {
    const k = parseSchedules('apiVersion: batch/v1\nkind: CronJob\nmetadata:\n  name: r\nspec:\n  schedule: "0 3 * * *"\n  timeZone: Asia/Tokyo\n  concurrencyPolicy: Replace\n')
    expect(k.jobs[0]).toMatchObject({ name: 'r', tz: 'Asia/Tokyo', runner: 'kubernetes', policy: 'Replace', line: 6 })
    const g = parseSchedules('name: CI\non:\n  schedule:\n    - cron: "0 3 * * *"\n    - cron: "0 15 * * *"\n', 'Europe/Paris')
    expect(g.jobs.map((j) => [j.name, j.tz, j.runner])).toEqual([
      ['CI 1', 'UTC', 'github'],
      ['CI 2', 'UTC', 'github'],
    ])
  })

  it('removes credentials from commands', () => {
    expect(redactCommand('PGPASSWORD=hunter2 pg_dump -h db')).toBe('PGPASSWORD=<redacted> pg_dump -h db')
    expect(redactCommand('curl -H "Authorization: Bearer abc.def" https://u:pw@x.io/a')).not.toMatch(/abc\.def|:pw@/)
    expect(redactCommand('mysqldump -uroot -pS3cret shop')).toBe('mysqldump -uroot -p<redacted> shop')
    expect(redactCommand('backup --token=0123456789abcdef')).toBe('backup --token=<redacted>')
  })
})

describe('daylight saving time', () => {
  const berlin = (runner: string) => jobsOf(`CRON_TZ=Europe/Berlin\n# runner: ${runner}\n30 2 * * * job\n`, 'UTC')

  it('cron runs a skipped 02:30 right after the jump and a repeated one once', () => {
    const spring = expand(berlin('cron'), day('2026-03-29'))
    expect(spring.map((r) => [utc(r.start), r.dst?.effect])).toEqual([
      ['2026-03-29T01:00', 'moved'],
      ['2026-03-30T00:30', undefined],
    ])
    const autumn = expand(berlin('cron'), day('2026-10-25'))
    expect(autumn.filter((r) => !r.skipped).map((r) => [utc(r.start), r.dst?.effect])).toEqual([
      ['2026-10-25T00:30', 'once'],
      ['2026-10-26T01:30', undefined],
    ])
  })

  it('Kubernetes skips a 02:30 in spring and runs it twice in autumn', () => {
    const spring = expand(berlin('kubernetes'), day('2026-03-29'))
    expect(spring[0]).toMatchObject({ skipped: 'dst', dst: { kind: 'gap', effect: 'skipped' } })
    const autumn = expand(berlin('kubernetes'), day('2026-10-25'))
    expect(autumn.filter((r) => r.dst?.effect === 'twice').map((r) => utc(r.start))).toEqual(['2026-10-25T00:30', '2026-10-25T01:30'])
  })

  it('leaves hourly jobs alone: elapsed time does not change', () => {
    const runs = expand(jobsOf('CRON_TZ=Europe/Berlin\n# runner: kubernetes\n0 * * * * job\n'), day('2026-10-25'))
    expect(runs.every((r) => !r.dst)).toBe(true)
  })

  it('finds the next change and names the day', () => {
    const r = analyze({ text: berlin('kubernetes').map(() => 'CRON_TZ=Europe/Berlin\n# runner: kubernetes\n30 2 * * * job').join(''), tz: 'UTC', now: NOW })
    expect(r.current.findings.map((f) => f.title)).toContain('job does not run on Sun 29 Mar')
    expect(r.verdict).toBe('dst')
  })
})

describe('overlap policies', () => {
  const week = { start: Date.parse('2026-03-02T00:00:00Z'), end: Date.parse('2026-03-02T03:00:00Z') }
  const runs = (policy: string) => expand(jobsOf(`# policy: ${policy}\n# takes: 50m\n*/30 * * * * job\n`), week)

  it('Allow stacks, Forbid skips, Replace stops the running one', () => {
    expect(runs('Allow').filter((r) => r.stacked)).toHaveLength(5)
    expect(runs('Forbid').filter((r) => r.skipped === 'busy').map((r) => utc(r.start))).toEqual(['2026-03-02T00:30', '2026-03-02T01:30', '2026-03-02T02:30'])
    const replace = runs('Replace')
    expect(replace.filter((r) => r.replaced)).toHaveLength(5)
    expect(replace[0]!.end - replace[0]!.start).toBe(30 * 60_000)
  })
})

describe('findings and the suggested schedule', () => {
  const ex = (id: string) => {
    const e = EXAMPLES.find((x) => x.id === id)!
    return analyze({ text: e.text, tz: e.tz, now: NOW })
  }

  it('spreads a crowded crontab without changing how often anything runs', () => {
    const r = ex('crowded-crontab')
    expect(r.current.peak.starting).toBe(7)
    expect(r.fix!.peak.starting).toBeLessThanOrEqual(2)
    const count = (runs: { job: number; skipped?: string }[], j: number) => runs.filter((x) => x.job === j && !x.skipped).length
    r.parsed.jobs.forEach((_, j) => expect(count(r.fix!.runs, j)).toBe(count(r.current.runs, j)))
    const backup = r.fix!.changes.find((c) => r.parsed.jobs[c.job]!.name === 'nightly backup')!
    expect(backup.to).toBe('30 3 * * *')
  })

  it('leaves a schedule alone when nothing starts together', () => {
    expect(ex('tidy').fix).toBeNull()
    expect(ex('tidy').verdict).toBe('fine')
  })

  it('catches schedules that do not mean what they say', () => {
    const ids = ex('surprises').current.findings.map((f) => f.id)
    expect(ids).toEqual(expect.arrayContaining(['never-1', 'every-minute-0', 'or-days-2']))
    expect(ex('surprises').verdict).toBe('broken')
  })

  it('moves GitHub workflows off minute 0', () => {
    const r = ex('github-hour')
    expect(r.fix!.jobs.every((j) => !j.cron.minute.values.includes(0))).toBe(true)
  })

  it('counts runs that start while the last one is still going', () => {
    const f = ex('crowded-crontab').current.findings.find((x) => x.id.startsWith('self-overlap'))!
    expect(f.title).toBe('stock sync runs over itself')
  })
})

describe('share links', () => {
  it('stores only the jobs, credentials removed, and replays to the same verdict', () => {
    const r = analyze({ text: '# takes: 40m\n*/30 * * * * PGPASSWORD=hunter2 /opt/sync.sh\nAPI_TOKEN=abc\n', tz: 'Europe/Berlin', now: NOW })
    const doc = toShared(r, '  Sync  ')
    expect(doc.title).toBe('Sync')
    expect(doc.text).not.toMatch(/hunter2|API_TOKEN/)
    const back = analyze({ text: checkShared(doc).text, tz: doc.tz, now: NOW })
    expect(back.verdict).toBe(r.verdict)
  })

  it('refuses documents with a credential left in', () => {
    expect(() => checkShared({ v: 1, title: '', tz: 'UTC', text: '0 0 * * * run --password=hunter2' })).toThrow(/redacted/)
    expect(() => checkShared({ v: 1, title: '', tz: 'Nowhere/Land', text: '' })).toThrow(/zone/)
  })
})

describe('limits', () => {
  it('reads at most 200 jobs', () => {
    const text = Array.from({ length: 205 }, (_, i) => `${i % 60} * * * * job${i}`).join('\n')
    const p = parseSchedules(text)
    expect(p.jobs).toHaveLength(200)
    expect(p.problems.at(-1)!.message).toMatch(/first 200/)
  })

  it('keeps each job distinct when names repeat', () => {
    const jobs: Job[] = jobsOf('0 * * * * /a/run.sh\n5 * * * * /a/run.sh\n')
    expect(jobs.map((j) => j.id)).toEqual(['a', 'a-2'])
  })
})
