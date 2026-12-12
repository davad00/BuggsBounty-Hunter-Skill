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
  ```

- **Submitter attestation is optional.** If the person who submits must defend the report on a call, set `comprehension.submitter_attestation: true` in the session profile. That person then answers the questions themselves, in their own words, before `submission/APPROVAL.yaml` is written. It is not required for every finding.

## Questions the agent answers

1. Which component makes the wrong decision, and what does it get wrong?
2. Change one thing in the request. Predict the result and say why. Then run the test and record the actual result.
3. Why do the obvious defenses not stop it (same-origin policy, WAF, CSP, auth check, input filter)?
4. What did you demonstrate, and what do you only claim? Separate them.
5. What conditions would make this unexploitable in the real world? (Configuration, deployment, version, required role, feature flag.)
6. Class-specific probe, when relevant:
   - Smuggling: which two systems disagree about the request boundary, and on which header?
   - SSRF: what did the server reach that you cannot reach, and does it return the response to you?
   - IDOR: how does the server identify the caller, and where is the missing ownership check?
   - XSS: what is the output context, and what makes the payload valid there?
   - OAuth/JWT: which value does the server trust that the client controls?
   - Race: what is the check, what is the use, and how wide is the window?

## Rules

- The agent answers from evidence files. An answer with no cited evidence is marked `unsupported`.
- A wrong or missing answer is written into `unknowns`. The finding continues; it cannot reach `human_verified`.
- The verifier may ask a question in a different form. The agent may teach the concept, then the verifier re-checks.
- `explanation.status` values: `pending` (not answered), `agent_answered` (answered, not verified), `human_verified` (verified), `not_required` (allowed only for internal notes that will never be submitted).

## What the lint checks

`lint-finding.mjs` cannot judge understanding. It only checks that `explanation.status` is `human_verified` before the report can reach `human_verified`. The judgment is a human's.
