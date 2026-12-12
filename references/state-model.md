# State model

A finding carries separate states. A technical result never implies a report or vendor state. The source of truth is `finding.yaml` (layout: `references/finding-layout.md`). `scripts/lint-finding.mjs` enforces the rules below. The vocabulary lives in `scripts/lib/enums.mjs`.

## Six independent axes

| Field | Values | Meaning |
|---|---|---|
| `status.research` | `lead`, `source_confirmed`, `local_reproduced`, `live_verified`, `dormant`, `local_only`, `killed` | How far the technical work got |
| `status.evidence_level` | `source`, `mocked`, `local_integration`, `production_component`, `end_to_end` | The strongest evidence that exists |
| `status.report` | `draft`, `evidence_complete`, `lint_clean`, `package_verified`, `human_verified` | How ready the report document is |
| `status.submission` | `unsubmitted`, `approved`, `sent`, `acknowledged`, `accepted`, `duplicate`, `invalid`, `closed`, `fixed`, `awarded` | Where the vendor interaction stands |
| `status.impact_confidence` | `low`, `medium`, `high` | How sure we are the impact is real for users |
| `vendor_disposition.value` | `none`, `needs_info`, `duplicate`, `accepted`, `informative`, `wont_fix`, `fixed`, `awarded` | The vendor's latest reply, with `next_action` and `follow_up` |

Flags, separate from all of the above:

- `flags.production_reachable`: `unknown`, `yes`, `no`
- `flags.provider_behavior_verified`: true or false. The third-party provider behaved as the finding assumes.
- `flags.real_user_impact_verified`: true or false. Impact on a real user was shown, not only on a test account.

Every `live` statement names its environment and target: `target.environment` and `target.live_target`. Use `environment: production | staging | local | synthetic | fixture`.

## Research states

| State | Use when |
|---|---|
| `lead` | An idea with no test yet |
| `source_confirmed` | The code or spec path exists and was read |
| `local_reproduced` | It reproduces in a local or integration run (`evidence_level` at least `local_integration`) |
| `live_verified` | Reproduced on a production or staging target with `production_reachable: yes`. Needs `production_component` or `end_to_end` evidence. |
| `dormant` | The feature is disabled or unreachable in production. Keep the notes, stop spending time. |
| `local_only` | Proven locally, not reachable in production, and the expected value does not justify more work |
| `killed` | Disproven, out of scope, or a duplicate of a root cause already tracked |

## Report ladder

`draft` → `evidence_complete` → `lint_clean` → `package_verified` → `human_verified`

- `evidence_complete`: each claim cites recorded evidence. Hashes match. No cited file is an environment failure or model output.
- `lint_clean`: the above, plus REPORT.md structure, status snapshot, CVSS, and redaction all pass.
- `package_verified`: the frozen package in `submission/` matches and holds no secrets, unrelated findings or internal notes.
- `human_verified`: the explanation gate was verified by a human or an independent reviewer.

The lint computes the highest rung the checks support. A stated rung above it is a problem: "status overstates evidence".

## Submission states

`unsubmitted` → `approved` → `sent` → `acknowledged` → `accepted` / `duplicate` / `invalid` / `closed` / `fixed` / `awarded`

- `approved` needs `submission/APPROVAL.yaml` and `report: human_verified`.
- `sent` and later need `submission/SEND.lock`, which is written only after the message went out (`references/submission.md`).
- Any submission state needs `report: human_verified`.

## Rules the lint enforces

| Rule | Why |
|---|---|
| `live_verified` needs environment `production` or `staging`, `live_target`, `production_reachable: yes`, and `production_component` or `end_to_end` evidence | A local or synthetic runtime is not live production |
| `production_reachable: no` means research is `dormant`, `local_only` or `killed` | Stop maintaining leads whose route is disabled |
| `local_reproduced` and `local_only` need `local_integration` evidence or higher | Source reading and mocks reproduce nothing |
| `production_component` evidence needs a production or staging target | Same reason as above |
| `impact_confidence: high` needs `real_user_impact_verified: true` and `end_to_end` evidence | Claimed impact is not demonstrated impact |
| Report state cannot exceed what the checks support | Stops status inflation |
| `REPORT.md` status snapshot must equal the status in `finding.yaml` | Stale-status detection |
| A `SEND.lock` with `submission` unsent is stale | The record says the send happened |
| Vendor disposition needs a submitted finding | Dispositions come from vendor replies |

## Structured flags from the lint

The lint prints these flags, and they must not be merged into one "passed" bit:

- `structure_pass`: REPORT.md has the required sections. A document check only.
- `status_snapshot_pass`: the report's status matches `finding.yaml`.
- `cvss_pass`: the vector is valid and the score matches it.
- `redaction_pass`: no secret, session material or unallowed email remains.
- `evidence_complete`: claims cite recorded, unchanged, non-failed evidence.
- `package_verified`: the frozen package matches.
- `human_verified`: a human verified the explanation.

A PASS on structure, CVSS or redaction does not show that the vulnerability is real. Only evidence and a human verification do.

## Finding-level flow

```text
lead ──(source read)──> source_confirmed ──(local run reproduces)──> local_reproduced
  │                                                                       │
  │ production route disabled                                             │ production check, authorized
  ├──> dormant / local_only                                               ▼
  │                                                                  live_verified
  └──> killed (disproven, out of scope, duplicate)                       │
                                                                         ▼
                             report: draft → evidence_complete → lint_clean → package_verified → human_verified
                                                                         │
                             submission: unsubmitted → approved → sent → vendor disposition
```
