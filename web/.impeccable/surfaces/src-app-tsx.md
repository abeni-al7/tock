---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Tock web app

Scope: the single page at web/src/App.tsx. Mode: Operate. Audience: platform engineers, SREs and backend developers who own a crontab, a folder of CronJobs or scheduled workflows, their reviewers, and whoever is on call after jobs collided or one did not run. Job: in two minutes, see where jobs pile up, which job runs over itself, which runs the clock change skips, doubles or moves, which lines do not mean what they say, and leave with a schedule to paste. Content: the pasted schedules with the zone, the job list (name, schedule, runner, zone, run time, runs a week), the verdict with the busiest minute, the week as a roll with a day in detail, the clock-change nights, findings worst first naming job and run, the suggested schedule replayed on the same week, share and explain. Constraints: schedules never leave the tab unless shared (jobs only, credentials removed) or explained (no commands); examples labelled as made-up paths; scheduler differences stated in words.

Owner away ("continue without stopping"); direction taken from the roll unattended, no decision page served.

## Direction contract

THESIS: A schedule is a piece of music for machines, and its bugs are the ones a roll editor catches by eye: too many notes struck in one column, a note held into its own next strike, a stretch of paper cut or spliced in twice where the clocks change. Tock cuts the week as a pianola roll, one lane per job, one punched slot per run, as long as the run lasts. Refuses the category default: a dark Gantt dashboard of coloured bars, or a pastel calendar app.

OWN-WORLD: Pianola roll paper. Cream roll paper ground (#f3ead3 family) with a slightly darker margin where the paper edge runs; punched slots read as holes through to the dark tracker bar behind (near-black brown #2b211a); the shell is piano lacquer (#1f1a17) with a brass rule (#b08d3c family). The roll editor's pencils carry state: red pencil marks problems only (a chord of starts, a note held over, a splice), blue pencil marks the suggested schedule only. Old Standard TT for the roll's printed titles (page title, verdict, panel titles, sparingly), Hanken Grotesk for UI and prose, Spline Sans Mono for schedules, times and numbers in tabular columns. Square corners, hairline rules, no shadows, no gradients.

STORY: The engineer pastes schedules (or opens an example), checks the zone and the job list, types run times where missing, reads the verdict and the busiest minute, reads the roll for the busiest day (chords circled in red pencil), opens the clock-change nights, reads findings with job and run named, switches the roll to the suggested schedule to see the same week in blue pencil, copies the new lines, and shares or explains.

FIRST VIEWPORT: Lacquer top bar: wordmark, Examples, Share, Explain. Left 4 of 12: Schedules panel (textarea in mono, zone select, detected format and line problems), then the job list as a dense table (lane number, name, schedule, runner, zone, run time input, runs a week). Right 8: verdict band (verdict, busiest minute with how many start, most running at once, runs a week), then the roll (signature) with Your schedule / Suggested switch, a week strip over seven days and the chosen day cut in full, then the clock-change nights, findings, the suggested schedule with what changed and why, Copy. Primary action: edit the schedules; everything reruns as you type.

FORM: Pianola roll, candidate 5 of 7, seed:d03121497ae115fe. Signature move: the roll. Each job is a lane with a fixed lane number; each run is a punched slot along a time axis that moves left to right, its length the run time; starts in the same minute form a chord that the red pencil brackets with its count; a run still going when the next strike comes shows the held note overlapping its successor, red pencilled; the clock change appears as a splice in the paper, an hour cut out (spring) or an hour pasted in twice (autumn), with the runs each scheduler skips, moves or doubles marked on it. The suggested schedule is drawn in blue pencil over the same roll, the original holes still visible. Raises: every time, count and schedule set in tabular monospace columns (from the datamatics field's numeric discipline); one hairline ruling system at one device pixel for hour and minute ticks (from the centre-rail setting); dense job rows with small meta (from the high-density web); a lane number per job used everywhere, roll, list, findings (from the catalog sleeve's numbering); lanes keep their order across every view and never reshuffle (from the transit diagram's fixed line order); the suggestion is a pencil layer over the roll that never edits the original punching (from the orienteering course over its terrain). All six challengers declined.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
