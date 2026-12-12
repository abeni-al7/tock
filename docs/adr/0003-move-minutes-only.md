# 3. The suggestion only moves minutes (and changing hours)

Date: 2026-12-12

## Context

A tool that rewrites schedules freely could flatten any pile-up, but the result would change what the jobs mean: a nightly report moved to the afternoon is not a fix.

## Decision

The suggested schedule changes the minute of jobs that start together with another job, and the hour only for set-hour jobs inside the hours the clocks skip or repeat. Day fields, months, frequency and steps are kept. Jobs that start alone are not touched. Placement is greedy: the longest job first, each at the minute where it overlaps least with what is already placed, preferring the smallest move.

## Consequences

Self-overlap (a 40-minute job every 30 minutes) is not fixed by moving minutes; the finding says to add flock -n or concurrencyPolicy: Forbid, or run it less often. The suggestion is not globally optimal, but it is stable, explainable per job, and reruns to the same result.
