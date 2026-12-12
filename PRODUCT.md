# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the owner's brief ("use the default choices"; the owner is away and asked for the work to continue without them); no interview was run. Facts marked (inferred) are open to correction.

## Platform

web

## Stack

delegated: a TypeScript core package (cron parser, crontab / Kubernetes CronJob / GitHub Actions readers, time-zone expansion with per-scheduler daylight saving rules, overlap policies, findings, a staggered schedule, credential redaction) that runs in the browser, in a Node CLI and in tests. React + Vite frontend, static. A small Go API stores shared cases for 30 days in Neon Postgres. Gemini is called from the browser with the user's own key.

## Users

Platform engineers, SREs and backend developers who own a crontab on a database host, a folder of Kubernetes CronJobs or a set of scheduled GitHub workflows, and the reviewer of the pull request that adds one more. Also whoever is on call when "the backup and the report fought over the database at midnight" or "the ledger job did not run on Sunday". They can read one cron line; nobody holds forty of them in their head over a real week. (inferred)

## Product Purpose

Tock lays every scheduled job onto a real week, with how long each run takes, and onto the nights the clocks change in each job's zone. It shows where jobs pile up in the same minute, which job runs over itself, which runs are skipped, doubled or moved by daylight saving time on the scheduler that actually runs them, and which lines do not mean what they say. It then suggests a schedule that only moves start minutes (and changing hours), with the same week replayed. Success: in two minutes an engineer sees the collisions they did not know about and has lines to paste.

## Positioning

crontab.guru explains one expression. Monitoring tools report a missed run after it happened. Tock shows the whole schedule over real calendar time, per scheduler, before it ships.

## Operating Context

A browser tab beside a pull request that touches a crontab or CronJob, or beside an incident channel. Input is pasted from a file. A shared link goes into the PR. In CI the same check runs as `tock check crontab --tz Europe/Berlin --fail-on dst`.

## Capabilities and Constraints

- Up to 200 jobs and 200 kB of input; analysis runs in the page in a fraction of a second.
- Schedules never leave the tab unless the user shares (jobs only, commands with credentials removed) or asks for an explanation (no commands at all).
- Daylight saving rules for Vixie cron and cronie, Kubernetes (robfig/cron) and GitHub Actions (UTC).
- Built-in examples are real failure shapes with made-up paths.
- AI is optional and uses the user's own Gemini key.

## Evidence on Hand

No users or testimonials. Behaviour is fixed by tests: a crontab where seven jobs start at Monday 00:00 drops to at most two starting together; a Kubernetes job at 02:30 in Europe/Berlin is skipped on 29 March and one at 01:30 in New York runs twice in November; a 40-minute job every 30 minutes stacks every run under Allow.

## Product Principles

1. Show the schedule on real time, not one expression at a time.
2. Every claim names the job and the exact run it is about.
3. A suggestion is shown working on the same week before it is offered, and keeps what each job means.
4. Nothing sensitive leaves the tab.

## Accessibility & Inclusion

WCAG 2.2 AA. The week is a picture with a table underneath (the job list and the run list). Problems are told by words and shapes, never colour alone. Reduced motion respected. Keyboard reachable throughout.
