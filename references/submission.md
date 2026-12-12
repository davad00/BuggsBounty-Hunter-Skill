# Submission: prepare, approve, send, record

Preparing a package and sending it are different operations. Preparing is the default. Sending needs a human's explicit approval for one named report, recipient and attachment set. Nothing in this skill sends mail, opens a ticket or posts to a vendor portal. The script `scripts/check-submission.mjs` has no network or mail code, and a test enforces that.

## 1. Prepare (default)

```bash
node scripts/lint-finding.mjs <finding-dir>                 # structure, CVSS, redaction, evidence, state
node scripts/check-submission.mjs <finding-dir> --freeze     # copies REPORT.md, evidence/, harness/ into submission/ and hashes them
node scripts/check-submission.mjs <finding-dir>              # package check: hashes, allowed files, secrets, other finding IDs
```

`--freeze` copies only `REPORT.md`, `evidence/` and `harness/`. `internal/` is never copied. Freezing requires `REPORT.md` to be final, because every later edit breaks the package. Run `--freeze` after the last change to the report.

The package check fails when:

- a file was changed after freezing, or a file was added that the manifest does not list;
- `REPORT.md` differs from the frozen copy;
- a file in the package is outside `REPORT.md`, `evidence/`, `harness/`;
- a secret, session material, or an unallowed email appears in the package;
- the package names another finding ID (for example `BB-0002`) in a report or evidence file.

## 2. Pre-send checks (before a human decides)

Done by the human or the agent, read-only:

- [ ] Scope and program rules still allow this report.
- [ ] Current reachability was rechecked, and the report says when.
- [ ] Duplicate check: disclosed reports and the vendor's public advisories were searched. `check-roots.mjs` shows no second open finding for this root cause.
- [ ] The package is the one frozen last, and its hash is recorded.
- [ ] Recipient and subject are confirmed by the human.
- [ ] Redaction and unrelated-content scan pass (`check-submission.mjs`).
- [ ] Vendor instructions are respected, for example "do not send more emails" or "use the form only".

## 3. Approve (human only)

The human, or the agent after the human's explicit instruction naming this report, writes `submission/APPROVAL.yaml`:

```yaml
report_id: BB-0001
report_sha256: "<hash from submission/MANIFEST.yaml>"
recipient: "security@vendor.example"
subject: "BB-0001 Invoice IDOR"
approved_by: "name"
approved_at: "2026-12-12T12:00:00Z"
```

An approval applies to one package hash. If the report changes, the approval must be reissued for the new package.

`--send-check` verifies the approval against the package:

```bash
node scripts/check-submission.mjs <finding-dir> --send-check
```

It fails when the approval is missing, names another report, carries another hash, or when `submission/SEND.lock` already exists.

## 4. Send (outside this skill)

The human or the harness sends the approved package through the channel the vendor uses. This skill does not send.

## 5. Record the send (one-send lock)

Only after the message went out:

```bash
node scripts/check-submission.mjs <finding-dir> --record-sent <message-id>
```

This writes `submission/SEND.lock` with the message ID, the time, the recipient, the subject and the report hash. It refuses to write when the send check fails, and it refuses when a lock already exists. Then update `status.submission: sent` in `finding.yaml` and refresh the status snapshot in `REPORT.md`.

## Vendor replies and dispositions

Record each reply as one disposition, with a next action and a follow-up date:

| Disposition | Meaning | Typical next action |
|---|---|---|
| `needs_info` | The vendor wants more proof | Send the requested evidence, if approved |
| `duplicate` | Known issue | Link the original and close this finding |
| `accepted` | Vendor accepts the issue | Wait for the fix and the award decision |
| `informative` | Not a security issue for them | Decide whether to contest with evidence or close |
| `wont_fix` | Accepted, not fixing | Decide on disclosure within the policy |
| `fixed` | Fix released | Retest with `references/fix-verification-and-patching.md` |
| `awarded` | Bounty or credit given | Record the amount in `internal/` |

Respect instructions in the reply. If the vendor says "do not send more emails", no further message is sent until the vendor reopens the thread. Record that instruction as the next action.

## Rules

- Prepare and send are separate commands, and the default is prepare.
- Approval is for one hash and one recipient. A new recipient needs a new approval.
- A package with `internal/` content, an unrelated finding, or a secret never leaves the machine.
- A duplicate root cause is not submitted twice. Add the variant to the existing finding.
