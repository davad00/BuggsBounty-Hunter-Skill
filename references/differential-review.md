# Differential review: hunt in what changed

Adapted from the Trail of Bits `differential-review` and `audit-context-building` skills (vendored). Use on open-source targets, programs that publish releases or changelogs, JS bundles that change between deploys, and fixes you want to check for regressions. New and changed code has had the least testing.

## Principles

1. **Risk first**: auth, crypto, value transfer, external calls, parsers, removed validation.
2. **Evidence-based**: every finding cites a commit, line, and a concrete attack scenario.
3. **Adaptive**: scale depth to size (below).
4. **Honest**: state coverage limits and confidence.
5. **Written output**: always produce a report file, not chat only.

## Pick a strategy by size

| Size | Strategy |
|---|---|
| under 20 files | Deep: read dependencies, full `git blame` |
| 20 to 200 files | Focused: one hop of dependencies, priority files |
| over 200 files | Surgical: critical paths only |

Risk beats size. A refactor is HIGH risk until shown otherwise; "Heartbleed was two lines".

| Risk | Triggers |
|---|---|
| HIGH | auth, crypto, external calls, value transfer, validation removed |
| MEDIUM | business logic, state changes, new public API |
| LOW | comments, tests, UI text, logging |

## Phases

0. **Triage** the changed files, label risk.
1. **Code analysis**: for each change, what was the old behavior, what is the new one, what invariant moved. Run `git blame` and read history for any removed security code.
2. **Test coverage**: is the modified code tested? Missing tests raise risk.
3. **Blast radius**: count callers and entry points. 50+ callers on a HIGH change deserves adversarial analysis.
4. **Deep context** on HIGH items. Build understanding function by function before hypothesizing (`audit-context-building`: line-by-line, stated assumptions, no early conclusions).
5. **Adversarial modeling**: attacker (who), capability (what they have), entry point (where). Write the concrete request sequence and the impact. State exploitability honestly.
6. **Report** with file and line references and commit IDs.

## Red flags (investigate at once)

- Code removed from a commit named "security", "CVE" or "fix".
- Access-control modifiers or checks removed, or widened (`internal` to `external`, role check dropped).
- Validation removed without a replacement, or moved after the sink.
- External calls added without checks. New parsers, deserializers, template renders.
- A change that undoes an earlier fix (re-introduction of a patched bug).
- A new feature flag or debug path.

## Bounty applications

| Target | How |
|---|---|
| OSS in scope | Diff the last release tags; read security-labeled and "hardening" commits and look for incomplete fixes. A fixed bug in project X often exists unpatched in sibling code, forks and dependents. |
| Web app JS bundle | Download the bundle each day or release (source maps if exposed), diff routes, API paths, feature flags and client-side checks. New endpoints are often less hardened. |
| Mobile app | Diff decompiled app versions: new deep links, exported components, API hosts. |
| A program's fix for your report | Diff the fix; apply `variant-analysis.md` to the sibling sites. |
| Public advisories | Find the patch commit for a CVE, then search for the same root cause in other components or in downstream copies (vendored libraries, forks). |

## Useful commands

```bash
git log --since="3 months ago" --stat --oneline -- path/
git log -S"isAdmin" --oneline -- .                 # when a symbol appeared/disappeared
git blame -L 120,160 -- path/file.py
git diff v1.4.0..v1.5.0 --stat
git diff -U10 v1.4.0..v1.5.0 -- path/auth/
rg -n "TODO|FIXME|XXX|HACK|disable|bypass|temporary" path/
```

## Report outline

Scope and strategy, risk table of changed files, findings (location, commit, attacker model, request sequence, impact, evidence level), coverage limits, and recommended follow-up tests. Templates are in `vendor/trailofbits-skills/plugins/differential-review/skills/differential-review/reporting.md`; common vulnerability patterns in `patterns.md`.
