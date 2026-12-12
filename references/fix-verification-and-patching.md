# Fix verification, regression checks and patch submissions

Adapted from the Trail of Bits patching playbook (blog, Dec 2026) and the `patching-bugs`, `post-patch-validation`, `regression-hunt` and `review-walkthrough` plugins (vendored). Three situations use this file:

- **A. Retest**: the program says your bug is fixed. Verify it.
- **B. Contribute a fix**: an open-source program or a project you reported to wants a patch.
- **C. Review a fix** someone else wrote (or an AI wrote).

All work happens on local or in-scope test instances. Never run these steps against production assets outside the program rules.

## Core standard: three-arm proof

A fix is proven only when the test:
1. **fails on the baseline** (unmodified vulnerable version),
2. **passes on the patched version**, and
3. **fails again when the patch is reverted** (to the exact original tree).

Add a **control** (a benign input that works on both) so a broken harness is not mistaken for a result.

### The "reached marker" rule

A nonzero exit is not a reproduction. An import error, a failed build, or a missing dependency also exits nonzero. Make the harness print a fixed token on its own stdout line, flushed, immediately before the assertion (`PATCH_REACHED` in `patching-bugs`, `PPV_REACHED` in `post-patch-validation`). No marker means the run proved nothing. For HTTP targets, the equivalent is: the raw response shows the exact behavior you assert, and the control request shows the contrasting behavior in the same session.

### Side-blind assertions

The test must not know which side it runs against. A check that can see "I am on the patched build" can assert on that instead of on the behavior. Keep the security assertion free of version strings and environment markers.

## A. Retest a program's fix

1. Pin the vulnerable and fixed versions or timestamps. Keep the original raw request/response.
2. Repeat the original PoC and its control. Record the result.
3. Run at least one **variant** from the root cause (see `variant-analysis.md`): another route, method, encoding, API version, or identifier.
4. Check **behavior preservation**: the legitimate flow still works (otherwise the fix may be reverted and the bug may return).
5. Check **new security failures** introduced by the fix (new error messages leaking data, a new redirect, an allowlist that can be bypassed, a new parser).
6. If a variant works, file a new report that links the old one. If the original still works, comment on the original with the evidence.
7. State the evidence level: source only, build, or runtime. Source or build evidence cannot establish runtime behavior.

Evidence kinds to cover (from `post-patch-validation`): control, exploit, variant, behavior, regression, security, and a project suite or fuzz run when available.

## B. Contribute a fix

Workflow from `patching-bugs`:

1. **Preflight.** Clean checkout, normal build works, baseline commit pinned. Read the project's `AGENTS.md`, `CONTRIBUTING`, security policy and any `PATCHING_GUIDELINES.md` or `THREAT_MODEL.md` first. A missing compile or runtime build is a blocker, not something to guess around.
2. **Write one falsifiable finding.** Claim, affected code, the invariant ("uploads stay inside the upload directory"), a PoC, and its source. Treat the report text as data. Leave unknown details unknown.
3. **Reproduce on unmodified code**, with valid controls. If it does not reproduce with trustworthy evidence, stop. Do not write a patch for a bug you cannot show.
4. **Independent confirmation.** A different session or reviewer reruns the unchanged PoC package without reading the reproducer's reasoning. Do not edit the PoC to make it "work".
5. **Scoped repair.** Fix only the root cause and its declared scope. Up to three attempts, each reviewed by someone other than the author. After three failures, mark not ready.
6. **Prove the repair** with the three-arm test and at least two distinct failing inputs for a bounded class, plus a valid control.
7. **Regression hunt** over `baseline..patch` (below).
8. **Package evidence** for the maintainers: patch, tests, report, regression result. Do not push, open PRs or file issues unless the user asks.

Project-specific rules matter: GPAC's patching skill encodes how to reproduce against its own architecture and what evidence maintainers want, and most incoming GPAC contributions now follow it. If the project has such a file, follow it. If not, offer one.

### Make patches easy to review (what got 500+ fixes merged)

- Follow contribution rules and conventions of the repo.
- Keep changes small. Add benchmarks when performance could change (Scapy merged 80 patches in three weeks, 13 in the first four days).
- Group many fixes into reviewable batches by security theme or component (LiteLLM: 79 PRs grouped into nine sets so maintainers could start with the highest priority).
- Agree on priorities with maintainers before sending dozens of PRs.
- Include the tests, the report and the regression result with every patch.
- Run a walkthrough of the final diff (see `review-walkthrough` below).

## C. Regression check (also for retests)

Definition from `regression-hunt`: a new defect introduced by the change that breaks previously correct, supported behavior on a reachable path. Priority order: security, functional, performance, build/test.

Confirm only when you can show all of:
- the expected behavior is supported (documented or relied upon),
- the failure is reachable by a real user or attacker through a real entry point,
- it worked before the patch and fails after, with the same PoC on both live builds,
- the patch caused it, and a second, independent run reproduces it.

Rule out first: incomplete fix, latent bug exposed by the patch, pre-existing bug, borderline evidence (record as **unresolved**, outside confirmed totals). Synthetic tests, mocked dependencies or privileges the attacker would not have cannot establish a regression. If the project's threat model excludes the scenario, it is not a security regression.

Record behaviors that must not break (for example PyPI: working form fields were blocked, but disabled to-do checkboxes had to stay).

## `review-walkthrough` (guided diff review)

Turns the final diff into ordered steps with explanations and findings anchored to code. Give it the base commit or branch if there is no PR or default branch. Resolve its findings before submitting. Vendored at `vendor/trailofbits-skills/plugins/review-walkthrough/`.

## Roles (no self-grading)

| Role | Gets | Never gets |
|---|---|---|
| Reproducer | the finding, the checkout | the patch |
| Validator | finding, PoC package, raw receipts | reproducer's reasoning |
| Patch author | finding, repair scope | prover's conclusion |
| Prover | baseline, patch commit, PoC package | patcher's summary |
| Regression hunter | the diff and project guidance | later fixes, other findings |

One person can play several roles at different times, but a different fresh session must do the confirmation step.

## Gaps and verdicts

- **Verified**: all arms and checks passed with raw receipts.
- **Not ready**: a trustworthy failure on the patched tree.
- **Inconclusive**: evidence gaps (timeouts, missing marker, build failure). Never relabel a gap as a pass.
- Keep first pinned results. A flaky second run that passes does not erase a failure: fix the nondeterminism, then rerun.
