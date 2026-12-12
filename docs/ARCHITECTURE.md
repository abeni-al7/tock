# Tock architecture

Tock is a page and a CLI over one TypeScript core. The page runs every analysis in the browser; the only server is a small Go service that stores share links.

```
core/      parser, expansion, findings, suggested schedule, share format, CLI (one dependency: yaml)
web/       React page over the core
server/    Go: POST/GET/DELETE /api/cases, Neon Postgres in production, memory locally
```

## From input to report

1. **Sources** (`sources.ts`). The input is sniffed: YAML with `kind: CronJob` or `on.schedule` is read as Kubernetes or GitHub Actions; anything else is a crontab. Every format becomes the same `Job`: name, five-field schedule, time zone, runner (cron, kubernetes, github), overlap policy (Allow, Forbid, Replace), typical minutes, and the command with credentials removed. Lines that cannot be read become problems with their line number instead of failing the whole input.

2. **Expansion** (`expand.ts`). Each job is turned into runs over a window by stepping through real minutes and reading the wall clock in the job's zone. Offsets come from `Intl` (the browser's own tz data), found once per window by an hourly scan and bisection, so the inner loop is arithmetic. When the wall clock jumps forward, the skipped minutes are checked; when it goes back, repeated minutes are recognised by comparing against the highest wall minute seen. What happens then depends on the runner (see ADR 0002). Overlap policies are applied afterwards, per job, in start order.

3. **Findings** (`findings.ts`). Some come from the expression alone (never runs, every minute of an hour, day fields ORed, GitHub at minute 0), some from the week of runs (pile-ups, self-overlap) and some from windows around the next two clock changes in each zone (skipped, doubled or moved runs).

4. **Suggested schedule** (`stagger.ts`). Jobs at a set hour inside a changing hour move to the first hour after it. Then jobs that share a start minute with another job get a new minute: longest first, each takes the minute where it overlaps least with what is already placed. Only the minute moves, so frequency, days and hour stay the same. A schedule where nothing starts together is left alone.

5. **Report** (`report.ts`). The same pipeline runs on the original jobs and on the suggested ones, so the page can show both weeks side by side.

## Share links

The page sends `{v, title, tz, text}`, where `text` is the jobs written back as a crontab with Tock's comments (`# name:`, `# takes:`, `# runner:`, `# policy:`) and redacted commands. Nothing else from the input is sent: no environment lines, no other YAML, no comments. The server checks the shape, the zone and the length, refuses text where a credential pattern is not followed by `<redacted>`, and stores the re-encoded document for 30 days with a hashed delete key. See ADR 0004.

## Explain

Explain sends the findings, the job list (names, schedules, zones, runners) and the suggested changes to Gemini with the user's own key, directly from the browser. Commands are not sent at all.
