# 2. Model daylight saving time per scheduler

Date: 2026-12-12

## Context

The same line behaves differently across schedulers when the clocks change. Vixie cron and cronie run a job set for a time inside the skipped hour right after the jump, and run a job inside the repeated hour once; jobs with "*" in the minute or hour follow the clock. Kubernetes uses robfig/cron, which matches the wall clock: a skipped time never comes and a repeated time comes twice. GitHub Actions evaluates schedules in UTC.

## Decision

Each job carries a runner, taken from where it came from (a crontab, a CronJob, a workflow) or from a `# runner:` comment. Expansion applies that runner's rule. Only jobs that ask for a set hour get DST findings; an hourly job keeps running every real hour and the clock change does not matter to it.

## Consequences

A crontab running on something other than Vixie or cronie (BusyBox, systemd timers converted by hand) may behave differently; the finding for a moved run says other implementations may skip it. The suggested schedule moves set-hour jobs to the first hour after the changing hours, which is safe on every scheduler.
