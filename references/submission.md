# Local package and independent review

Node 22+; no service or installation required. Preparation is the default. The commands below neither contact a recipient nor transmit files. The human reviewer and the person authorizing delivery have different decisions to make.

## 1. Check and freeze

Finish the [schema 3 finding](finding-layout.md). Confirm scope, unresolved limits, record privacy, duplicate causes and recipient instructions. Review all files to be included, including evidence source descriptions. Close outstanding blockers.

```text
node scripts/finding.mjs status <dir> --json
node scripts/check-submission.mjs <dir> --freeze
node scripts/check-submission.mjs <dir>
```

Freeze requires checks reaching `lint_clean`, no recorded blockers, and a draft compatible with the review desk. It stages and validates `REPORT.md`, `evidence/` and optional `harness/`, then creates `submission/content/` and a private `submission/MANIFEST.yaml`. It refuses an existing submission directory. Update `status.report` to `package_verified` after success. Keep the report unchanged.

`package_sha256` covers sorted relative paths and file hashes plus the stable finding metadata, including claims, scope and technical state. Report/submission states, disposition, explanation verification and per-claim review outcomes are lifecycle records. The checker compares the original and frozen file sets and rejects missing or unlisted files, links, unexpected content, privacy hits and references to other findings. Use a [fresh revision](finding-layout.md#migrate-or-create-a-revision) if content changes.

## 2. Fix the destination and prepare the independent review

Fill in `<dir>/internal/delivery.yaml` (copy `templates/delivery.yaml` if missing):

```yaml
author: "Case author"
recipient_label: "Example quality team"
recipient: "quality@example.invalid"
subject: "BB-0001 Local export discrepancy"
```

Obtain the reviewer's public card separately and confirm the full fingerprint. The reviewer can create it in `BuggsBounty-Review-v2/reviewer.html`. Only the reviewer handles the encrypted private key and passphrase. Keep output paths outside the finding and choose new filenames.

```text
node scripts/check-submission.mjs <dir> --approval-digest
node scripts/review.mjs prepare <dir> trusted-public.json packet.json
node scripts/review.mjs workspace <dir> trusted-public.json workspace.json
```

`prepare` produces a `bb.packet/2` for the existing reviewer. `workspace` is optional: open its `bb.workspace/2` in `BuggsBounty-Review-v2/index.html`, or use the [desk CLI](../BuggsBounty-Review-v2/buggsbounty-review/references/commands.md). Both use the same record and canonical packet digest. Each frozen folder maps to one revision-1 workspace, keyed by its package and packet digests. Edit the source finding for revisions; desk edits require a new review and will not verify against the source.

The packet includes the full report, cited text exhibits, classification and confidence, exact passages, scope, limits, public reviewer card and both digests. The reviewer votes on each citation, the evidence manifest, every supplemental text attachment and the complete report. Uncited evidence blocks freezing. Check the full exhibits, not only their excerpts. `approval_sha256` binds the package, author, recipient label, exact recipient and subject. The label is visible; confirm the exact destination, subject and digests independently before signing.

Desk limits: numeric `BB-` IDs of 4–6 digits, local/staging/production, 12 votes total (up to 10 citations with no supplemental attachments), 65,536 characters per exhibit including the report, substantial quotes up to 1,500 characters. Include a substantive single line in Summary. See [format](../BuggsBounty-Review-v2/buggsbounty-review/references/format.md). If incompatible, stop at local draft review. Do not relabel an environment or omit material evidence to fit.

## 3. Verify the decision and explanation

The independent reviewer opens the packet in `reviewer.html`, checks the supplied records and returns an ECDSA-signed decision. Import it with the **same independently trusted card**:

```text
node scripts/review.mjs apply <dir> trusted-public.json decision.json
node scripts/review.mjs verify <dir> trusted-public.json
```

Import stores the signed reasons under `internal/reviews/<packet-digest>.json` and updates claim review statuses. A return exits 1; read the reasons and use a new revision. A private note or second opinion cannot replace a signature. A changed route requires a fresh packet and approval.

The same reviewer separately verifies the [explanation](explanation-gate.md), recording `explanation.status: human_verified`, `verified_by` equal to the card name, `verified_at` in UTC, and `package_sha256` from the manifest. Set `status.report: human_verified` only once the verification is complete. Lint checks the recorded fields. `review.mjs verify` and `--send-check` verify the cryptographic decision; the signature authenticates the reviewed packet, not the truth of the observations or the human's identity.

## 4. Explicit human delivery approval

Only after the human approves the named report, attachments, destination and subject, complete `submission/APPROVAL.yaml` from `templates/approval.yaml`. Use `report_id`, both digests from `--approval-digest`, exact `recipient` and `subject`, `approved_by` and `approved_at`. Use actual UTC ISO timestamps in order: signed decision ≤ explanation verification ≤ approval ≤ external delivery. Future timestamps are rejected. If clocks disagree, reconcile the records before continuing. Set `status.submission: approved` and checkpoint. Never auto-generate approval from a lint result.

```text
node scripts/session.mjs checkpoint <dir> state --mode PACKAGE --next "Confirm handoff with the human"
node scripts/check-submission.mjs <dir> --send-check trusted-public.json
```

The check revalidates lint, approval, attachment set, complete signed decision against the trusted card, recorded verification and absence of `SEND.lock`. A missing prerequisite is a blocker. Only `submission/content/` is the shareable file set. Delivery happens outside this skill.

## 5. Record external delivery and follow-up

Only after an actual external delivery:

```text
node scripts/check-submission.mjs <dir> --record-sent <message-id> trusted-public.json
```

The checker revalidates, creates `submission/SEND.lock` exclusively and updates `finding.yaml` to `sent`. Never refresh `REPORT.md` after freezing. If interrupted after lock creation, reconcile status with the existing lock; never repeat delivery. Record later status, vendor disposition, next action and follow-up date in `finding.yaml` and checkpoint the change. A reply, request for more information or new recipient does not authorize another delivery.
