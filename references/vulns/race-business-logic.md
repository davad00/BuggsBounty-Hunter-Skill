# Race conditions and business logic

## Mechanism you must be able to explain
- **Race condition (TOCTOU):** the server checks a condition and then acts, with a window between the two. Parallel requests all pass the check before any updates state (redeem a coupon many times, withdraw more than the balance, bypass a limit, create duplicate resources, use a one-time token twice).
- **Business logic:** the app's rules can be violated by sequence, values or roles the designers did not expect (negative quantities, skipping workflow steps, replaying steps, price or currency tampering, trusting client-computed totals, cross-feature interactions, state machine bypass).

## Where to look
Coupons, gift cards, referrals, balances and transfers, inventory and booking, vote/like counters, one-time links and invitations, 2FA attempt limits, rate limits, signup uniqueness (email/username), file or subscription limits, multi-step checkouts and approvals.

## How to confirm
1. Write the invariant in plain words ("a coupon is usable once", "balance cannot go negative").
2. Race: send the same request 10 to 30 times in parallel. Use the single-packet attack (HTTP/2) in Burp Repeater "send group in parallel" or Turbo Intruder. Compare to sequential requests as the control.
3. Record count, method, success rate, and the final state that violates the invariant (screenshot of balance or duplicate records). Intermittent results need several runs.
4. Logic: tamper one field at a time (quantity, price, ids, step order). Replay old tokens. Skip steps by calling later endpoints directly. Use only test data and test payments in sandbox mode.
5. Keep the amount of abuse minimal. Two redemptions prove it; do not drain real value.

## Legitimate impact claims
The invariant broken, the financial or integrity effect per exploit, and repeatability. Avoid claiming unlimited loss unless you showed there is no cap.

## False positives
- Duplicate-looking results caused by idempotent retries that the backend dedupes later.
- Rate limit absent on endpoints with harmless effects.
- UI shows the wrong total but the server charges correctly (verify the final charge).
- Behavior documented as intended (promo stacking allowed).

## Prior art
`node scripts/search-h1.mjs "race condition"`, `references/data/h1-top-by-weakness/business-logic-errors.md`.
