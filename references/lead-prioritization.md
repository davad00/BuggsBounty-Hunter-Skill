# Lead order and prioritization

Optimize for payable findings, not interesting ones. Spend proof effort only where the expected value justifies it.

## Order of work

1. **Scope and program rules.** Is the asset in scope, and is the bug class allowed? Stop here if not.
2. **Feature enabled and reachable?** Check production, cheaply, with read-only requests. Is the route on? Is the account type required available? Is the feature gated by a flag?
3. **Source or handler decision.** Read the code path, or the spec, to decide whether the bug can exist at all.
4. **Local integration proof.** Reproduce in a local or staging copy, with a control.
5. **Production component proof.** Confirm the same behavior in the reachable production component, within authorization.
6. **Full impact chain.** Show each link of the chain working, and only then claim the chain.

A lead that fails step 2 becomes `dormant` or `local_only` and stops, unless the expected value justifies maintaining it. Do not build proof for a route that production has disabled. Real case: a social-login and OIDC lead had extensive local proof before a cheap production check showed those routes were disabled.

## Score each lead

Score each criterion from 0 (bad) to 3 (good). The total is a ranking aid, not a payout prediction.

| Criterion | What to ask |
|---|---|
| Reachability | Can an attacker reach it on the live target without special setup? |
| Demonstrated impact | What did a test actually access or change? |
| Novelty and duplicate risk | Is the root cause already known for this program? Check disclosed reports (`search-h1.mjs`) and the program's changelog. |
| Program policy fit | Does the policy list this class as in scope, and is it not on the exclusion list? |
| Proof cost | How many hours to reach `end_to_end`? Lower cost scores higher. |
| Program responsiveness | Does the vendor reply and triage? This guides priority only. |
| Expected payout confidence | Is there a published ladder or payout history? |

Rules for the last criterion:

- No published ladder and no payout history: write `unknown`, or a broad range with the assumptions stated. Never present an internal estimate as a likely vendor commitment.
- Responsiveness is not payout evidence. A responsive program moves a lead up the queue. It does not raise the expected payout.

## Kill rules

- Production disabled: `dormant` or `local_only`.
- Disproven by source or local proof: `killed`, with the reason in `internal/`.
- Same root cause already tracked: merge it as a variant of that root (`check-roots.mjs`). Do not open a second finding.
- Out of scope or excluded by policy: `killed`, and record the policy line.

Write each kill into `internal/` with its reason, so the same lead is not reopened later without new facts.
