# Triage brocards

Seven rules of thumb for deciding whether a lead deserves more work, adapted from the Trail of Bits `vulnerability-triage-brocards` skill (vendored), which adapts William Woodruff's "Brocards for vulnerability triage" (https://vulnbrocards.com/). Use them in two places:

1. **Self-triage** before you spend time proving a lead or filing a report.
2. **Reading a program's reply** ("informational", "N/A", "works as intended") to decide whether to push back with evidence or accept it.

Evaluate in order. Stop at the first DISMISS unless a full evaluation is wanted. Record PASS, DISMISS, or NEEDS-MORE-INFO with a reason.

| # | Brocard | Quick test | Typical bounty example |
|---|---|---|---|
| 1 | No vulnerability without a threat model | Can you say "an attacker with [capability] can [action] to achieve [impact]"? | "Missing header X" with no attack |
| 2 | No exploit from the heavens | Does triggering it require power that already exceeds the impact? | Admin can edit config, so "admin can edit config" |
| 3 | No vulnerability outside of usage | Does any real caller reach this code path? | Unused endpoint behind a flag that is off in production |
| 4 | No vulnerability from standard behavior | Does the specification require or permit it? (A stricter promise by the implementation can still fail.) | Behavior that RFC mandates |
| 5 | No vulnerability from documented behavior | Does documentation describe it and warn about misuse? | Documented public API key, documented redirect |
| 6 | No cure worse than the disease | Would the fix cause more harm than the bug? | Breaking every customer to block a theoretical path |
| 7 | The report is neither necessary nor sufficient | Strip the CVE number and CVSS. Does the technical description alone justify action? | "Library X has CVE-Y" without reachability |

## How to use the result

- **DISMISS**: log the brocard number and reason in your hunt notes. Move on.
- **NEEDS-MORE-INFO**: name the exact missing evidence (a second role account, a reachability trace, a doc link) and get it, or drop the lead.
- **ACCEPT**: proceed to proof (`references/validation-and-proof.md`) and the false-positive gates (`references/false-positive-verification.md`).

## Guard rails in both directions

Do not wrongly dismiss:
- "Only reachable in debug mode": confirm debug is off in production. Many ship with it on.
- "Needs local access": local access is a realistic threat model for mobile, shared hosts and containers.
- "Nobody uses that API": check traffic, JS bundles, mobile app and docs before concluding.
- "The spec allows it": check whether the product claims a stricter posture.

Do not wrongly accept:
- "It has a CVE": brocard 7.
- "High CVSS": a formula, not a verdict.
- "Better safe than sorry": brocard 6.
- "Can't prove it's not exploitable": the reporter carries the burden (brocard 1).
- "Others patched it": their usage may differ (brocard 3).

## Output format

```
## Triage: <lead>
| # | Brocard | Verdict | Rationale |
...
Overall: ACCEPT / DISMISS / NEEDS-MORE-INFO
Next step: <prove | request info | drop>
```

For the long form with nuances and examples, read `vendor/trailofbits-skills/plugins/vulnerability-triage-brocards/skills/vulnerability-triage-brocards/references/brocards-detail.md`.

## Pushing back on a "not applicable" reply

Only push back when you can answer the brocard they used with evidence. Example: for brocard 3 (outside of usage), show a real request from the production app that reaches the code. For brocard 2, show the attacker lacks the power assumed (a normal user, not an admin). If you cannot, accept the decision and note what you learned.
