# Finding layout

One finding is one directory and one source of truth. Duplicate drafts, stale statuses and evidence spread across folders are the failures this layout prevents.

```text
<finding-id>/                  e.g. BB-0001/
  finding.yaml                 status, claims, versions, CVSS, unknowns, explanation. Source of truth.
  REPORT.md                    vendor-facing report. Its status-snapshot must match finding.yaml.
  evidence/                    raw requests, responses, logs, transcripts
    MANIFEST.yaml              every evidence file: path, sha256, command, environment, data type, result class, time
  harness/                     reproducible scripts and tests that generate the evidence
  internal/                    estimates, prior art, triage notes, the explanation gate answers, the environment ledger
    environment-ledger.yaml
    explanation.md
  submission/                  frozen vendor package, created by check-submission.mjs --freeze
    REPORT.md
    evidence/ harness/         copies of the frozen folders
    MANIFEST.yaml              package hashes and the report hash
    APPROVAL.yaml              written by a human, per package hash (optional until approval)
    SEND.lock                  written after the send, one per package
```

Templates: `templates/finding.yaml` and `templates/REPORT.md`.

## Root causes and variants

One root cause gets one finding. Its variants are added to that finding as claims, each with its own evidence, and listed in REPORT.md under "Variants Checked". Do not open a second finding for a variant. Set the same `root_cause_id` on every finding that shares a root cause, and run `scripts/check-roots.mjs <findings-root>` to find duplicates.

## Claims and evidence

Every claim names the evidence files that support it:

```yaml
claims:
  - id: C1
    text: "A user of tenant A reads invoice 2 of tenant B."
    evidence: [evidence/req-001.txt, evidence/req-002.txt]
```

Each evidence file records its command, environment and data type. Use `scripts/evidence.mjs` so the hash and metadata are written for you:

```bash
node scripts/evidence.mjs add <finding-dir> evidence/req-001.txt \
  --command "curl -s http://127.0.0.1:3102/api/Invoices/2" \
  --environment local --data synthetic --result-class pass
node scripts/evidence.mjs verify <finding-dir>
```

- `--environment`: `production`, `staging`, `local`, `synthetic`, `fixture`.
- `--data`: `synthetic` for your own accounts and fixtures, `real` for data from a real user or a real account you do not own. Real data stays redacted.
- `--result-class`: `pass`, `product_fail` (the behavior under test failed), `env_fail` (the setup failed; not proof).

## Lint and checks

```bash
node scripts/lint-finding.mjs <finding-dir>         # all flags and problems
node scripts/lint-finding.mjs <finding-dir> --json  # machine-readable
node scripts/scan-secrets.mjs <finding-dir>         # redaction scan on its own
```

The lint reports `structure_pass`, `cvss_pass`, `redaction_pass`, `evidence_complete`, `status_snapshot_pass`, `package_verified` and `human_verified` as separate flags. A structure pass does not show that the vulnerability is real.

## Frozen package

The vendor sees only `submission/`. Build it with `check-submission.mjs --freeze`. The procedure is in `references/submission.md`.

## Format

`finding.yaml` uses a restricted YAML subset that `scripts/lib/yaml-lite.mjs` reads without dependencies: maps, lists, scalars, and flow lists of plain scalars. Anchors, multi-line strings and tags are not supported. Keep it plain.
