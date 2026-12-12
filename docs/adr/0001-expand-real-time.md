# 1. Expand schedules over real time, not by pattern

Date: 2026-12-12

## Context

Most cron tools explain one expression ("at 02:30 every day"). The problems Tock looks for only show up when many jobs are laid out on a real calendar: pile-ups at minute 0, a job that runs longer than its interval, a run that the clocks skip.

## Decision

Every job is expanded into concrete runs over a window of real time (a week, plus about two days around each clock change in the next year) by stepping through minutes. Findings are computed from those runs.

## Consequences

A week is 10,080 minutes; for 200 jobs that is about two million matches, which runs in well under a second because time-zone offsets are found once per window and the inner loop does no date formatting. The page defers the analysis while typing so input stays responsive. Runs outside the window (a yearly job) are not drawn in the week view; they still appear in the job list and in findings that do not need the calendar.
