# Tock spec

## The problem

Scheduled jobs are written one at a time and fail together. A crontab or a folder of Kubernetes CronJobs grows until forty jobs fire at minute 0, a nightly backup overlaps the report that reads the same tables, a job that takes 70 minutes is scheduled hourly with `concurrencyPolicy: Allow`, and twice a year daylight saving time makes a 02:30 job run twice or not at all (Vixie cron and Kubernetes differ here). Tools like crontab.guru explain one expression. Nothing shows the whole schedule, with durations, over real calendar time.

## What Tock does

Paste a crontab, a set of Kubernetes CronJob manifests, or GitHub Actions `schedule:` blocks, with optional typical durations. Everything runs in the browser.

1. **Parse** each schedule (5-field cron with names, ranges, steps, lists, `@daily` style macros, `L`/`#` not supported and said so), its time zone (`CRON_TZ=`, `TZ=`, `timeZone:` in Kubernetes; GitHub Actions is always UTC), and its concurrency policy.
2. **Expand** every run over a chosen window (a week by default, or a window around the next DST change in the chosen zone) using the real time zone rules from the browser's `Intl` data.
3. **Findings**, worst first:
   - DST: runs skipped in the spring gap or doubled in the autumn overlap, stating which cron implementation does which.
   - Self-overlap: duration longer than the interval, with the policy (Allow piles up, Forbid skips, Replace kills).
   - Pile-ups: the minutes where the most jobs start at once, and the peak concurrent running count.
   - Collisions between named jobs the user marks as conflicting (same database, same lock).
   - Schedules that never run (`0 0 30 2 *`), or run far more often than the name suggests (`* 2 * * *` runs 60 times).
   - Day-of-month and day-of-week both set (cron ORs them; people expect AND).
4. **Fix**: a staggered schedule that spreads jobs off the top of the hour while keeping each job's frequency and its window, with the same view re-run.
5. **Views**: a week grid (days by hours) with each run drawn at its time and duration, a concurrency strip, a DST close-up, and a table per job (next runs, runs per day).
6. Share (30 days) and Explain (user's Gemini key).

## CLI

`tock check crontab.txt --tz Europe/Berlin --fail-on dst` for CI.

## Done means

A developer pastes their CronJobs, sees that `30 2 * * *` in Europe/Berlin will not run on 29 March and will run twice on 25 October under Vixie cron, sees that 14 jobs start at 00:00 Monday, and copies a staggered schedule whose peak drops to 3.
