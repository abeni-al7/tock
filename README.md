# Tock

See your scheduled jobs on a real week before the pager does.

Paste a crontab, Kubernetes CronJobs or GitHub Actions workflows. Tock expands every schedule over the coming week in the time zone each scheduler actually uses, and draws it as a piano roll: one lane per job, one slot per run, as long as the run takes. It marks the minutes where many jobs start together, the runs that are still going when the next one is due (and what the concurrency policy does about it), and what each scheduler does on the nights the clocks change. Vixie cron runs a job from the skipped hour just after the jump; Kubernetes skips it; on the night the clocks go back, Kubernetes runs a job in the repeated hour twice.

It also reads lines that do not mean what they look like: `0 0 30 2 *` never runs, `* 3 * * *` runs sixty times in its hour, and a line with both day-of-month and day-of-week set runs on either day, not both.

Then it suggests a schedule that only moves start minutes (and hours that fall inside a clock change), so every job keeps its days and how often it runs, and replays the same week on it.

**Live:** https://tock-cron.vercel.app (open an example, or paste your own; schedules stay in the tab)

![Tock on a crowded crontab](docs/media/tock-demo.gif)

## Examples

| Input | What Tock finds | Suggested |
| --- | --- | --- |
| A shop crontab in Europe/Berlin | 7 jobs start on Monday at 00:00; a 40-minute sync every 30 minutes runs over itself; the 02:30 backup runs late on the night the clocks go forward | Start minutes spread across the hour, the backup at 03:30. Busiest minute goes from 7 jobs to 1, most running at once from 7 to 4 |
| Kubernetes CronJobs in America/New_York | `ledger-close` at 02:30 does not run on 14 March; `invoice-run` at 01:30 runs twice on 7 November; a 75-minute job every hour under `Replace` is stopped 167 times a week | Both nightly jobs moved to the 03:00 hour |
| GitHub Actions schedules | Three workflows due at minute 0, when GitHub's queue is busiest and runs are often late or dropped | Minutes 1, 2 and 3 |
| A few surprising lines | A month-end job that never runs, a log rotation that runs every minute of its hour, a digest that runs on either day | |
| A tidy crontab in Europe/London | Nothing to fix | |

## Use it

In the browser: paste schedules, set run times with `# takes: 20m` above a line (or in the jobs table), read the verdict and the roll, open a clock-change night, then switch the roll to the suggested schedule and copy it. Share makes a 30-day link that holds the jobs only, with passwords, tokens and keys removed from commands. Explain asks Gemini with your own key and never sends commands.

In CI:

```sh
node core/src/cli.ts check /etc/cron.d/app --tz Europe/Berlin              # exit 1 on a clock-change problem or worse
node core/src/cli.ts check k8s/cronjobs.yaml --fail-on overlap
node core/src/cli.ts check .github/workflows/nightly.yml --format markdown  # for a pull request comment
```

## Run it locally

```sh
npm install
npm test                          # core and web tests
cd server && go test ./...        # share server
cd server && go run ./cmd/tock-api   # in-memory store on :8799
cd web && npm run dev             # http://localhost:5189
```

## How it is built

- `core/`: TypeScript, one dependency (`yaml`). A five-field cron parser with the day-of-month/day-of-week OR rule, readers for crontabs (`CRON_TZ`, system crontab user column, `flock -n`), CronJob manifests and workflow files, minute-by-minute expansion over real time using the browser's time zone data, each scheduler's clock-change rule, overlap policies, findings, the stagger, redaction and the CLI.
- `web/`: React and Vite. The design is a pianola roll: holes punched in paper for runs, red pencil for problems, blue pencil for the suggestion, and the clock-change nights drawn as splices in the roll.
- `server/`: Go and Neon Postgres. Stores shared cases (jobs only, redacted) for 30 days behind an origin check, body limit, rate limits, a time zone check and a hashed delete key.

[Specification](docs/SPEC.md), [architecture](docs/ARCHITECTURE.md), [decision records](docs/adr/), [deploying](docs/DEPLOY.md).

The examples use made-up paths. Tock does not know how long your jobs take unless you tell it; jobs without a run time are drawn as one minute and listed in a note.
