import { describe, expect, it } from 'vitest'
import { EXAMPLES, analyze } from '@tock/core'
import { buildPrompt, citations } from '../src/lib/explain.ts'
import { chords, dayEdges, dayOf, dayStats } from '../src/lib/view.ts'

const NOW = Date.parse('2026-12-12T12:00:00Z')
const report = (id: string) => {
  const e = EXAMPLES.find((x) => x.id === id)!
  return analyze({ text: e.text, tz: e.tz, now: NOW })
}

describe('the roll', () => {
  it('cuts the week into seven local days starting at midnight', () => {
    const r = report('crowded-crontab')
    const edges = dayEdges(r)
    expect(edges).toHaveLength(8)
    expect(new Date(edges[0]!).toISOString()).toBe('2026-12-06T23:00:00.000Z')
    expect(edges[7]! - edges[0]!).toBe(7 * 86_400_000)
  })

  it('opens on the day with the busiest minute and finds its chord', () => {
    const r = report('crowded-crontab')
    const edges = dayEdges(r)
    const d = dayOf(edges, r.current.peak.startingAt)
    expect(d).toBe(0)
    expect(dayStats(r.current, edges)[0]!.peak).toBe(7)
    const c = chords(r.current.runs, edges[0]!, edges[1]!, 4)[0]!
    expect(c.jobs).toHaveLength(7)
  })
})

describe('explain', () => {
  it('never sends commands', () => {
    const r = analyze({ text: '*/30 * * * * PGPASSWORD=x /opt/secret-tool --flag\n', tz: 'UTC', now: NOW })
    const prompt = buildPrompt(r)
    expect(prompt).not.toMatch(/PGPASSWORD|--flag|\/opt\//)
    expect(prompt).toContain('*/30 * * * *')
  })

  it('separates citations of real findings from invented ones', () => {
    expect(citations('See [F1] and F2, also F9.', 2)).toEqual({ known: [1, 2], unknown: [9] })
  })
})
