// Built-in examples. Hosts and paths are made up.

export interface Example {
  id: string
  title: string
  story: string
  tz: string
  text: string
}

export const EXAMPLES: Example[] = [
  {
    id: 'crowded-crontab',
    title: 'A crontab that grew for five years',
    story: 'Every job was added at minute 0. The sync takes longer than its interval, and the backup sits in the hour the clocks change.',
    tz: 'Europe/Berlin',
    text: `# /etc/cron.d/shop on db-1
CRON_TZ=Europe/Berlin

# name: nightly backup
# takes: 70m
30 2 * * * /usr/local/bin/pg-backup.sh --target s3://backups/shop

# name: order export
# takes: 25m
0 * * * * /opt/shop/bin/export-orders

# name: search reindex
# takes: 35m
0 * * * * /opt/shop/bin/reindex --changed-since 1h

# name: price feed
# takes: 12m
0 * * * * /opt/shop/feeds/run.sh google

# name: stock sync
# takes: 40m
*/30 * * * * /opt/shop/bin/sync-stock

# name: sitemap
# takes: 8m
0 0 * * * /opt/shop/bin/sitemap

# name: weekly report
# takes: 45m
0 0 * * 1 /opt/shop/bin/report --weekly

# name: session cleanup
# takes: 5m
0 */6 * * * /opt/shop/bin/cleanup-sessions
`,
  },
  {
    id: 'kubernetes-dst',
    title: 'CronJobs in New York across the clock change',
    story: 'Kubernetes follows the wall clock: a 02:30 job is skipped in March and a 01:30 job runs twice in November.',
    tz: 'America/New_York',
    text: `apiVersion: batch/v1
kind: CronJob
metadata:
  name: ledger-close
  annotations:
    tock/takes: 20m
spec:
  schedule: "30 2 * * *"
  timeZone: America/New_York
  concurrencyPolicy: Forbid
  jobTemplate:
    spec:
      template:
        spec:
          containers:
            - name: close
              image: registry.example.com/ledger/close:3.2
---
apiVersion: batch/v1
kind: CronJob
metadata:
  name: invoice-run
  annotations:
    tock/takes: 15m
spec:
  schedule: "30 1 * * *"
  timeZone: America/New_York
  jobTemplate:
    spec:
      template:
        spec:
          containers:
            - name: invoices
              image: registry.example.com/billing/invoices:7.0
---
apiVersion: batch/v1
kind: CronJob
metadata:
  name: fx-rates
  annotations:
    tock/takes: 75m
spec:
  schedule: "0 * * * *"
  timeZone: America/New_York
  concurrencyPolicy: Replace
  jobTemplate:
    spec:
      template:
        spec:
          containers:
            - name: fx
              image: registry.example.com/fx/rates:1.9
`,
  },
  {
    id: 'github-hour',
    title: 'GitHub workflows at the top of the hour',
    story: 'Scheduled workflows run in UTC and GitHub is busiest at minute 0, when runs are delayed or dropped.',
    tz: 'UTC',
    text: `name: Nightly build
on:
  schedule:
    - cron: "0 0 * * *"
---
name: Dependency audit
on:
  schedule:
    - cron: "0 */6 * * *"
---
name: Stale issues
on:
  schedule:
    - cron: "0 0 * * *"
`,
  },
  {
    id: 'surprises',
    title: 'Schedules that do not mean what they say',
    story: 'A job meant for 02:00 that runs 60 times, one that waits for 30 February, and one that runs on the 1st and on every Monday.',
    tz: 'UTC',
    text: `# name: rotate logs
* 2 * * * /usr/sbin/logrotate /etc/logrotate.conf

# name: month-end close
0 0 30 2 * /opt/finance/close-month

# name: first-Monday digest
0 9 1-7 * 1 /opt/mail/digest
`,
  },
  {
    id: 'tidy',
    title: 'A schedule that is already spread out',
    story: 'Jobs start at different minutes, the backup avoids the changing hours, and the long job skips a run rather than stacking.',
    tz: 'Europe/London',
    text: `CRON_TZ=Europe/London
# name: backup
# takes: 50m
15 4 * * * /usr/local/bin/backup.sh

# name: export
# takes: 10m
7 * * * * /opt/app/export

# name: reindex
# takes: 20m
37 * * * * /opt/app/reindex

# name: sync
# takes: 25m
*/30 * * * * flock -n /run/sync.lock /opt/app/sync
`,
  },
]
