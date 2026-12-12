# 4. Share links store normalised jobs, not the input

Date: 2026-12-12

## Context

Crontabs and manifests carry secrets: `PGPASSWORD=...` on the command line, tokens in environment lines, credentials in container args. A share link that stored the input would publish them.

## Decision

The page writes the parsed jobs back as a crontab containing only names, schedules, zones, runners, policies, run times and commands with credentials removed (`redact.ts`: secret-named variables and flags, bearer tokens, URL passwords, `-p` passwords, long random strings). Environment lines and everything else in the input are dropped. The server refuses a document where `password=`, `token:` and similar are followed by anything but `<redacted>`, as a second check.

## Consequences

Opening a shared link shows the normalised crontab, not the original YAML; the analysis is the same because runners and policies are kept as comments. Redaction is pattern based and can miss a secret with an innocent name; the share panel says what is removed so people can check before sharing.
