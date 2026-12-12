# Variant analysis: find the other instances

Adapted from the Trail of Bits `variant-analysis` skill (vendored; includes Semgrep and CodeQL templates under `resources/`). Use immediately after you confirm one bug and want the siblings, or after a program fixes a bug and you want to know whether the fix is complete. Not for first-pass discovery.

Why it pays: one root cause rarely has one manifestation. Variants cluster because of developer habits, copy-paste, API misuse, framework idioms and **incomplete fixes**. Duplicates and "fix bypass" findings come from this.

## Five steps

1. **Understand the root cause.** Answer: what operation is dangerous, what data makes it dangerous, what protection is missing, what context enables it. Write one sentence: "[Untrusted data] reaches [dangerous operation] without [required protection]." For a logic bug, state the broken invariant ("only the owner may read an invoice").
2. **Exact match.** Reproduce the original with the narrowest request or pattern and confirm it hits. If your pattern misses the known bug, you misunderstood the bug.
3. **Generalize one element at a time.** Change one thing, run, read every result, decide, continue or revert. Do not jump to a fully abstract pattern.
4. **Stop when over half the results are noise.** Revert and take a different abstraction.
5. **Triage** each candidate with the proof gate and `false-positive-verification.md`. Report patterns that failed too.

## Expansion axes for web, API and mobile targets

Each axis must be concrete (named identifiers or endpoints), independent and grounded in what you saw.

| Axis | What to try |
|---|---|
| Same parameter, other endpoints | The same `id`/`url`/`redirect` parameter on sibling routes and other HTTP methods |
| Same endpoint, other representations | JSON vs form vs XML, query vs body, array/duplicate parameters, `PUT`/`PATCH`/`DELETE` where `GET` was checked |
| Other API versions and clients | `/v1` vs `/v2` vs `/internal`, mobile API vs web API, GraphQL vs REST, legacy hostnames |
| Related identifiers | `userId`, `ownerId`, `accountId`, `orgId`, `creatorId`, `uuid` vs numeric ID |
| Other tenants/roles | Same action as a lower role, other org, invited user, deactivated user, guest |
| Same sink, other sources | Other inputs that reach the same fetch, render, query, or template (headers, filenames, imports, webhooks, PDF/image processors, email templates) |
| Encoding and parser differentials | Case, trailing slash, double encoding, unicode normalization, path parameters, null bytes, host-header and proxy variants |
| Data-type edge cases | null vs empty vs zero, both sides null, negative numbers, very large values, empty arrays |
| Other regions, subdomains, environments | staging, regional hosts, acquired-company domains running the same code |
| Documentation or naming mismatches | Functions or flags named `deny`, `restrict`, `validate` that do not do so |
| Incomplete fix | The patched path vs sibling paths, different encoding, a different entry point to the same function, a time-of-check race, a feature flag |

## Abstraction ladder (white-box or JS bundles)

| Level | Pattern | Use |
|---|---|---|
| 0 | Literal vulnerable code (`rg`) | Calibrate understanding, match count 1 |
| 1 | Metavariables for names | Copy-paste variants |
| 2 | Structure (Semgrep `pattern-inside`) | Component audit |
| 3 | Semantic / taint (Semgrep taint, CodeQL) | Full sweep, expect to triage |

Tools: ripgrep for recon, Semgrep for iteration, CodeQL for precision. Run searches across the whole root, not the directory of the first bug. For black-box targets, the "code" is your traffic corpus: search your Burp history and the JS bundle for the same parameter, route or sink.

## Why hunts fail

1. Narrow scope (only the original module or endpoint).
2. Pattern too specific (one attribute, not the family).
3. One vulnerability class (missing null, inverted check, wrong default).
4. Happy-path testing only (never null, empty, boundary).
5. Generalizing too fast.

## Fix-bypass checklist (after the program patches your bug)

1. Rerun the original PoC on the fixed build, and the control.
2. Test at least one variant derived from the root cause, not a cosmetic payload change.
3. Try the sibling endpoints, methods, versions and encodings above.
4. Check that the fix still handles legitimate use (a fix that breaks real functionality will get reverted).
5. Report the bypass as a new finding that references the old report, with its own proof.

## Output

For each hunt: root cause statement, axes searched, patterns tried (including dead ends), candidates with verdicts, and a suggested regression test or rule so the class does not return (Semgrep/CodeQL rule if source is available). Template: `vendor/trailofbits-skills/plugins/variant-analysis/skills/variant-analysis/resources/variant-report-template.md`.
