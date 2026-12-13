# Report template

This page describes the legacy standalone `scripts/proof-gate.mjs` format. For schema 3 use [templates/REPORT.md](../templates/REPORT.md) and [finding layout](finding-layout.md); the technical snapshot is required.

````markdown
# <Vulnerability class> in <component> allows <attacker> to <concrete effect>

## Summary
Two or three sentences: what is wrong, where, and what an attacker gains. Name the asset and role.

## Scope
- Asset: <in-scope host/app and version/build if known>
- Program rule/scope reference: <policy section or asset list entry>
- Attacker model: <who, what they can do, what they cannot do>
- Attacker privileges required: <none | any user | role X>
- User interaction: <none | victim opens link | ...>

## Root Cause
Mechanism in 3 to 6 sentences, in your own words. Which component decides wrongly, what input crosses which boundary, and why the usual defense does not apply.

## Steps to Reproduce
Numbered, from a clean state. Each step is one action. Include accounts used (attacker account A, victim account B, both owned by the tester).

1. ...
2. ...

### Request
```http
<raw request, secrets redacted>
```

### Response
```http
<raw response showing the bug>
```

### Control
```http
<same request without the payload / with own object>
```
Difference: <what changes and why that proves the bug>.

## Impact
What was demonstrated (facts), then what follows (inference), clearly separated.
- Demonstrated: ...
- Possible but not demonstrated: ...
- Data class affected and who is affected: ...

## Severity
CVSS v3.1 or v4.0 vector: `CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:N/A:N`
One line per metric explaining the choice.

## Proof
Screenshots or video (URL bar visible), out-of-band logs, timestamps. List attachments.

## Remediation
Specific to this code path. One to four lines. Not a generic OWASP paste.

## Variants Checked
Sibling endpoints, methods, API versions, encodings and identifiers tested for the same root cause, with results (found, not vulnerable, not tested). If a program fix exists, say whether a root-cause variant of the fix was tried.

## Not Verified
List what you did not test or could not confirm (other roles, other endpoints, production vs staging, bypass of the fix).
````

## Style rules

- Title states the class, the component and the effect. No hype words.
- Use the program's terminology and asset names.
- Raw requests and responses beat prose.
- Redact secrets and personal data. Use only data you own.
- Keep it short enough that a triager reproduces it in ten minutes.
- One root cause per report. Related variants go in the same report only if one fix addresses them all.
- Never include impact language you cannot back with a step above.

