# Vendored companion skills

Unmodified copies of third-party skills, kept so this skill works offline and each one can be loaded on demand. Nothing here is loaded automatically. `SKILL.md` and `references/` point to the right one for each phase.

| Folder | Source | Pinned commit | License |
|---|---|---|---|
| `trailofbits-skills/` | https://github.com/trailofbits/skills | `c8b882174a4a67ef0ff56ea9eb1f02fd62e764e5` | CC BY-SA 4.0 (`trailofbits-skills/LICENSE`), made by Trail of Bits |
| `openai-security-threat-model/` | https://github.com/openai/skills (`skills/.curated/security-threat-model`) | `49f948faa9258a0c61caceaf225e179651397431` | Apache-2.0 (`LICENSE.txt` in folder) |

Attribution and share-alike: the Trail of Bits files are redistributed unchanged under CC BY-SA 4.0. The adapted notes in `references/` that borrow their ideas credit the source skill by name. If you redistribute this folder, keep this file and the license files.

Refresh to the latest upstream with `node scripts/sync-companions.mjs`.

## What is vendored and when to use it

| Plugin (under `trailofbits-skills/plugins/`) | Use in a hunt | Adapted notes |
|---|---|---|
| `vulnerability-triage-brocards` | Pre-submission self-triage, or answering "informational/N/A" | `references/triage-brocards.md` |
| `fp-check` | Gate before a finding is called real | `references/false-positive-verification.md` |
| `variant-analysis` | After one bug is confirmed, find siblings and fix bypasses | `references/variant-analysis.md` |
| `differential-review` | Open-source target, a new commit, a fix, or a release diff | `references/differential-review.md` |
| `patching-bugs`, `post-patch-validation`, `regression-hunt`, `review-walkthrough` | Fix verification, retest, and white-box patch submissions | `references/fix-verification-and-patching.md` |
| `cvss-scoring` | CVSS v4.0 vector with per-metric reasoning | `references/cvss-v4.md` |
| `sharp-edges`, `insecure-defaults` | Fail-open defaults and footgun APIs in source or config | `references/vulns/insecure-defaults.md` |
| `agentic-actions-auditor` | GitHub Actions that run AI agents | `references/vulns/ci-agentic-actions.md` |
| `firebase-apk-scanner` | Android apps with a Firebase backend (scanner.sh is an active scanner: authorized scope only) | `references/vulns/firebase-baas.md` |
| `supply-chain-risk-auditor` | Dependency risk when the program includes OSS or supply chain | `references/vulns/ci-agentic-actions.md` (section on dependencies) |
| `audit-context-building` | Understanding unfamiliar source before hunting in it | `references/methodology.md` |
| `static-analysis`, `semgrep-rule-creator`, `semgrep-rule-variant-creator` | Semgrep/CodeQL/SARIF for white-box targets | `references/tools-library.md` |
| `burpsuite-project-parser` | Search large Burp project files | `references/tools-library.md` |
| `openai-security-threat-model` | Threat model for a repo or a target app | `references/threat-model.md` |

Several of these plugins use Python (`uv run`) or shell scripts. Read a script before you run it. Only run scanners against assets that are in scope.
