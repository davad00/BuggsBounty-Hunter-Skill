# Explanation gate

The gate checks that someone understands the bug before a report goes to a vendor. It does not stop research, drafting or local proof.

## Who does what

- **Agent answers, with evidence.** The agent writes its answers to the questions below into `internal/explanation.md`, and cites the evidence file for each one.
- **Human or independent reviewer verifies.** A person who did not write the answers checks them against the evidence and the report, then records the result in `finding.yaml`:

  ```yaml
  explanation:
    status: human_verified
    verified_by: "name or reviewer id"
    verified_at: "2026-12-12T12:00:00Z"
    package_sha256: "<current package_sha256 from submission/MANIFEST.yaml>"
  ```

- **Submitter attestation is optional.** If the person who submits must defend the report on a call, set `comprehension.submitter_attestation: true` in the session profile. That person then answers the questions themselves, in their own words, before `submission/APPROVAL.yaml` is written. It is not required for every finding.

## Questions the agent answers

1. What behavior was expected, what was recorded, and in which component, version and environment?
2. What changed between the supplied observation and its comparison? Explain the predicted and recorded results. Mark unavailable comparisons unverified.
3. What contrary evidence or alternative explanation is present? Does the cited passage omit any material qualification?
4. Which conclusions are direct observations, which are interpretations and which remain unverified?
5. What limits the conclusion to this environment, sample, role or time window? Does the report make any broader claim?
6. Can the reviewer locate the passages and reconcile them with the report, recorded limitations and attached file set?

## Rules

- The agent answers from evidence files. An answer with no cited evidence is marked `unsupported`.
- A wrong or missing answer is written into `unknowns`. The finding continues; it cannot reach `human_verified`.
- The verifier may ask a question in a different form. The agent may teach the concept, then the verifier re-checks.
- `explanation.status` values: `pending` (not answered), `agent_answered` (answered, not verified), `human_verified` (verified), `not_required` (allowed only for internal notes that will never be submitted).

## What the lint checks

`lint-finding.mjs` checks the verification record, UTC timestamp, package hash and supported claim statuses. It cannot judge understanding. The verifier must use the same name as on their independently trusted public card. `--send-check` additionally verifies the signed packet, matching reviewer and human delivery approval. See [submission](submission.md).
