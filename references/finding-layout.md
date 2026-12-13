# Local finding folders · schema 3

Use Node 22+. Paths in commands are relative to the installed skill. Pass the user's private working folder as `<dir>`. Use one new folder per active root cause, fill the project and scope first and keep the uppercase `REPORT.md` name. Adapt an external format only as a separate export.

```text
node scripts/finding.mjs init <new-dir> BB-0001
node scripts/finding.mjs example <different-new-dir>
```

`init` creates the report, finding, evidence directory, delivery template and first checkpoint. Use 4–6 digits and omit the ID if the folder already uses that name. `example` is optional and creates a self-contained fictional case. Both require a new directory under an existing parent.

```text
BB-0001/
  finding.yaml                   private source of truth
  REPORT.md                      report with technical snapshot
  evidence/                      redacted UTF-8 text
    MANIFEST.yaml                source descriptions, environment, hashes and times
  harness/                       optional redacted text attachments
  internal/                      private
    session.yaml                 progress, blockers and next step
    delivery.yaml                author, recipient label, exact recipient and subject
    explanation.md               reviewer notes on the explanation
    environment-ledger.yaml      optional environment record
    reviews/<packet-digest>.json signed decisions
  submission/
    content/                     frozen REPORT.md, evidence/ and optional harness/
    MANIFEST.yaml                package identity and file hashes
    APPROVAL.yaml                human approval record
    SEND.lock                    one external delivery record
```

Only `submission/content/` is the vendor-facing file set. `internal/`, workspaces, private approvals and the parent `submission/` directory are not exports. Do not put confidential data or unrelated notes into the report, exhibits, file names or source descriptions.

## Register a supplied exhibit

Place a redacted text file under `evidence/`. The `--command` value records its provenance as text; the helper never executes it. The evidence manifest is included in the frozen package. Use a description safe to share.

```text
node scripts/evidence.mjs add <dir> evidence/counts.txt --command "Supplied reconciliation record 12" --environment local --data synthetic --result-class pass
node scripts/evidence.mjs verify <dir>
```

Environments: `local`, `staging`, `production`, `synthetic`, `fixture`. Data: `synthetic` or redacted `real`. Results: `pass`, `product_fail` (observed unexpected behavior) or `env_fail` (setup failed; unusable as proof). Preserve the original environment. Use a separate finding for a different environment if necessary.

## Claims

For an exhibit whose second line reads `Expected entries 8. Exported entries 7.`:

```yaml
claims:
  - id: C1
    text: "This export contains seven entries instead of the expected eight."
    classification: observed
    environment: local
    confidence: medium
    limitations:
      - "Only this single export was supplied."
    review_status: pending
    evidence:
      - path: evidence/counts.txt
        lines: "2"
```

Use unique IDs, a classification (`observed`, `inferred`, `unverified`, `contradicted`), a matching environment, confidence (`low`, `medium`, `high`), a limitations list and `review_status: pending`. The decision importer sets `supported` or `returned`. Every inference must state a limit. Use exact 1-based inclusive lines such as `"2"` or `"3-5"`. A citation is not a content judgment. A reviewer must compare statement and passage.

At least one observation is required for evidence completeness. Keep unresolved items in the draft until recorded in `unknowns` and `Not Verified`; never erase contradictory evidence. Each recorded evidence file must support a citation before freezing. Keep unrelated working material private. Fill all report sections, including the same CVSS vector as in the YAML. Both versions are recalculated locally; use [inspection](inspection.md) for a score or a comparison before drafting. Updating report or delivery state does not require editing the technical snapshot.

## Sync and inspect

```text
node scripts/finding.mjs sync <dir>
node scripts/finding.mjs status <dir> --json
node scripts/check-roots.mjs <active-project-root>
```

`sync` copies the current technical snapshot and claim summaries, exact line references, evidence hashes and limits into `REPORT.md`. It does not copy full exhibit contents. It needs one `<!-- bb-proof -->` marker on its own line under Proof, or the previous generated block. Leave hand-written notes outside the marked area. A checksum prevents overwriting manual edits. For a manual report, omit the marker and explicitly cite every `evidence/file.txt:2-4` range under Proof. `sync` is optional for manual reports.

`status` is read-only. It shows the declared status, computed checks, blockers, signature result and next action. Add `--card trusted-public.json` for a frozen finding to verify the independent signature and handoff checks. Without the trusted card, `handoff_ready` is always false. Exit 0 means no blocking error detected for this stage, not permission to deliver. Exit 1 indicates problems or a returned decision; 2 means command failure. For just the mechanical flags use `node scripts/lint-finding.mjs <dir> --json`. For a clean draft advance `status.report` to `lint_clean` before packaging. Check [submission](submission.md) for the remaining steps.

## Checkpoints

```text
node scripts/session.mjs checkpoint <dir> start --mode REPORT --next "Complete the summary"
node scripts/session.mjs checkpoint <dir> claim --done "C1 checked"
node scripts/session.mjs checkpoint <dir> blocker --blocker "Missing record" --next "Request the missing record"
node scripts/session.mjs checkpoint <dir> state --resolve "Missing record" --next "Read the new exhibit"
node scripts/session.mjs checkpoint <dir> interrupt
node scripts/session.mjs resume <dir>
```

Write a checkpoint after editing the source files, including manual changes to claims, classification, review or status. The latest checkpoint retains completed items, open blockers and the next action. Automatic events: `evidence`, `freeze`, `review`, `sent`. `resume` returns 1 when the finding, report or control records changed since the checkpoint. Reconcile with the source, verify evidence hashes separately, then checkpoint again. No background timer or autosave of unsaved editor buffers is assumed.

## Migrate or create a revision

```text
node scripts/migrate-finding.mjs <original-dir> <new-draft-dir>
```

The destination must not exist. A schema 2 source becomes a schema 3 draft with `revision: 1`, unverified claims, null line numbers and pending review. Replace the nulls only after checking each exhibit. A schema 3 source keeps its citations and increments the revision bound to the package digest, so an old signature cannot approve an identical new draft. The utility verifies and copies recorded evidence, the report and any environment ledger. It leaves the prior package, approval, private notes, old decisions and optional harness files in the original directory. Reassess attachments and maintain the original separately from the active-project root. Never migrate a sent folder to repeat a delivery.

`finding.yaml` uses the restricted YAML subset in `scripts/lib/yaml-lite.mjs` (maps, lists and plain or quoted scalars). Use block lists for citations. No anchors, tags or multiline blocks.
