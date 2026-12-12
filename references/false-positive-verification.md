# False-positive verification

Adapted from the Trail of Bits `fp-check` skill (vendored). Use it on any lead that survived the brocards, and on every scanner or LLM suggestion. Output: **TRUE POSITIVE** or **FALSE POSITIVE** with evidence. Not for discovering new bugs.

## Step 0: restate the claim

Write these before any analysis. If you cannot, ask for clarification. Many false positives collapse here.

- Exact claim ("blind SSRF in `/api/import?url=` reaching 169.254.169.254").
- Alleged root cause (which component, which missing check).
- Trigger (the request an attacker sends).
- Claimed impact.
- Threat model: privilege of the attacker, what they already have, whether a sandbox or role boundary applies.
- Bug class (pick the class-specific checks below).
- Execution context and callers: when is this path reached in normal use?
- Architectural context: other layers (WAF, gateway, ORM, framework escaping, CSP) that may protect it.

## Route

- **Standard** (single component, clear class, no concurrency, straight source-to-sink): linear checklist below.
- **Deep** (ambiguous claim, 3+ services in the path, race/TOCTOU, logic bug with no spec, standard was inconclusive): one phase at a time with written evidence per phase, and a separate reviewer for the gates. See `vendor/trailofbits-skills/plugins/fp-check/skills/fp-check/references/deep-verification.md`.

## The 13-item checklist (apply all)

1. Trace the full validation chain backwards. Do not judge a snippet in isolation.
1a. Map the conditions that must hold to reach the sink. They may make the bad state impossible.
2. Tell defensive assertions from vulnerabilities.
3. Confirm the data path with a real request, step by step. Do not assume input reaches the sink.
4. Identify the data source and its trust level (user input, config, constant, server-generated ID).
5. Check bounds and arithmetic relationships (if a minimum is enforced earlier, the subtraction cannot underflow).
6. TOCTOU needs proof that the value can change between check and use.
7. Read the API contract (some APIs cannot overflow or inject regardless of input).
8. Internal storage set by trusted components is not attacker input.
9. A pattern that looks vulnerable is not a vulnerability.
10. A race needs proof of concurrent access and no synchronization.
11. Real versus theoretical impact. Would this lead to code execution, privilege escalation, data exposure, or account takeover?
12. Defense in depth versus primary control. A failed secondary control is not a vulnerability while the primary holds.
13. Apply the list rigorously for every lead, not in your head.

## The six gates (all must pass for TRUE POSITIVE)

| Gate | Passes when |
|---|---|
| 1. Process | Every phase has written evidence |
| 2. Reachability | An attacker can reach and control the data; a real request shows it |
| 3. Real impact | Direct security impact with a concrete scenario, not only robustness |
| 4. PoC validation | A runnable PoC shows control, trigger and impact |
| 5. Math/bounds | The vulnerable condition is possible (algebra or measurement shows it) |
| 6. Environment | No protection (CSP, SOP, sandbox, WAF, ACL, framework) entirely blocks it |

Run all phases even after one fails, then issue the verdict:

```
LEAD #3 FALSE POSITIVE: reflected value in /search
  Gate 6 (Environment) FAIL: response is application/json with nosniff and no HTML context; not executable.
```

## Web and API bug-class checks (add to the generic list)

| Class | Extra verification |
|---|---|
| XSS | Executes in a real browser on an in-scope origin. Content type, output context, CSP, cookie flags noted. Self-XSS and non-HTML responses are not findings. |
| IDOR/BOLA | Two accounts you own. Object belongs to B, A reads or writes it. Control with A's own ID. Object IDs that are public by design do not count. |
| SSRF | Out-of-band hit or internal content returned. State full, partial or blind. A URL parameter that only echoes a string is not SSRF. |
| SQLi | Reproducible boolean/time/error difference with controls and repeats. Rule out caching and WAF noise. |
| Open redirect, CORS, CSRF | Show the attack with a real victim session. Check SameSite, token binding, credentials flag, and whether the data is public. |
| Auth/JWT/OAuth | Show which value the server trusts but the client controls. End-to-end takeover of a second owned account. |
| Race | Count, concurrency method, success rate, and the broken invariant. |
| Info disclosure | Is it sensitive, is it live, is it already public (public API keys, public bucket by design)? Verify credential liveness with a read-only call only. |
| Takeover | Dangling DNS plus a claimable resource, with a benign proof file served. |
| Mobile | Version, device, clean install, why a realistic attacker reaches it. |

## Red flags (recurring false-positive patterns)

- Reports about validation or error-handling code itself.
- "Dangerous function" flagged without checking its inputs are bounded or constant.
- Context-blind snippets: debug-only, installer-only or test-only paths treated as production.
- Reflections in a non-executable context, 200 with an error body, status code mistaken for success.
- An LLM-written explanation that restates the pattern but never traces the path.
- "Looks critical" without a demonstrated step.

## Batch triage

With many leads: restate all claims first (this removes the obvious ones), route each independently, do standard ones first, then deep ones. After verifying, look for **chains**: findings that individually fail a gate (for example a low-impact open redirect and an OAuth redirect_uri check) may combine. A chain counts only when every link is shown to work.

## Final summary

Counts (TRUE POSITIVE / FALSE POSITIVE), the list of true positives with one line each, the list of false positives with the failed gate. Anything neither confirmed nor rejected is listed as **unresolved** with the missing evidence.
