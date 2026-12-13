# CVSS v4.0 scoring practice

Adapted from the Trail of Bits `cvss-scoring` skill (vendored, with metric definitions and worked examples in `vendor/trailofbits-skills/plugins/cvss-scoring/skills/cvss-scoring/references/`). The skill ships a pinned copy of the official FIRST calculator. Use `node scripts/finding.mjs inspect <record.json>` with the [vector record format](inspection.md#cvss); the linter independently recalculates the score. Use `score_source: first-offline` for a local result or `first-calculator` for an existing FIRST calculator record. The vector, score and source must agree.

Programs differ. If the program requires CVSS v3.1, use it and say so. Otherwise prefer v4.0. `scripts/proof-gate.mjs` accepts both.

## Procedure

1. **Extract facts first** to avoid anchoring on adjectives: vulnerable component, how it is reached, privileges needed, what the attacker achieves, the system boundary, prerequisites, user interaction, exploit maturity.
2. If any of AV, AC, AT, PR, UI cannot be determined, ask. Do not default silently.
3. Score exploitability, then vulnerable-system impact (VC/VI/VA), then subsequent-system impact (SC/SI/SA).
4. Give one line of justification per metric. Mark guesses `[ASSUMED]`.
5. Score what you **demonstrated**. Theoretical chains are not scored.

## Metrics in short

| Metric | Values | Notes |
|---|---|---|
| AV Attack Vector | N / A / L / P | Furthest distance from which the attack can be launched. A network service is still AV:L if the attacker needs a local shell. |
| AC Attack Complexity | L / H | Evasion of security-enhancing mechanisms (ASLR, DEP, secrets). Not "has prerequisites". |
| AT Attack Requirements | N / P | Deployment conditions (specific config, race, on-path position). New in v4.0. |
| PR Privileges Required | N / L / H | |
| UI User Interaction | N / P / A | Passive = involuntary (visits a page). Active = conscious action (installs, clicks through a warning). |
| VC / VI / VA | H / L / N | Impact inside the vulnerable system. |
| SC / SI / SA | H / L / N | Impact on separate systems outside the boundary. |

## Common mistakes to reject

- "It is on the network, so AV:N". Judge where the attacker must be.
- "It is serious, so everything is High". Justify each impact metric. RCE gives VI:H, but VC:H only if data is actually exposed and VA:H only if availability can be denied.
- Counting a dedicated database or embedded library as a "subsequent system". Same-function components belong in the vulnerable system.
- "SC/SI/SA are None because nothing is mentioned". Identify the boundary. A victim's browser affected by XSS can be a subsequent system.
- "Worst case when unsure". Use the reasonable worst case and flag `[ASSUMED]`.
- AC:H because of prerequisites (use AT:P).
- UI:R translated to UI:A by default (choose between P and A).
- Using v3.1 vocabulary (Scope, UI:R) in a v4.0 vector. Translate and say so.

## When not to score

If there is no exploitable weakness (design concern, quality issue), say so and do not invent metrics.

## In the report

```
Severity: CVSS:4.0/AV:N/AC:L/AT:N/PR:L/UI:N/VC:H/VI:N/VA:N/SC:N/SI:N/SA:N  (calculator link)
AV:N  reached over the public API
PR:L  any registered user
VC:H  read arbitrary invoice records of other tenants (demonstrated with two owned accounts)
SC/SI/SA:N  no impact outside the application demonstrated   [ASSUMED]: none found
```

Program severity tables (P1 to P5) may override. Quote the program's mapping and your CVSS separately.
