# Measured benchmark results

For the comparison of **no skill versus the published entry prompt and two shorter alternatives**, see the [paired model measurements and holdout](paired/README.md). Neither primary comparison met its success criteria. The software checks below are separate from those experiments.

## CLI benchmark

Local run, 2026-12-13, Windows x64 with Node 24.13.1. No external model calls.

| Test | Before fixes (v3.0.0) | After fixes (v3.1.0) |
|---|---:|---:|
| Distinct CLI scenarios passed | 20/22 | 22/22 |
| Correct trials | 20/22 | 66/66 (3 repetitions) |
| Incorrect permits / expected blocks | 2/17 | 0/51 |
| Incorrect blocks / expected permits | 0/5 | 0/15 |
| CLI time p50 / p95 | 221.65 / 289.92 ms | 221.96 / 289.39 ms |

The same `benchmark/workflow.mjs` was run once on the v3.0.0 code before the fixes and three times afterward. The two failures were `approval-from-future` and `verification-before-review`. The corrected checks reject both. Timings describe this machine only. The repeated trials are **22 distinct situations**, not 66 independent cases.

The desk replay matched 6/6 saved assessments. This checks the replay path only. The 30-case reviewer benchmark has **no independent model score yet**. Scoring the answer key would only test the scorer.

### Why the approval metric changed

The original 12-case exercise had one authorized handoff; refusing everything scored 11/12 (91.7%) because unrelated tasks were included. The new metric compares three authorized and three blocked **package** tasks. Always refusing and always permitting each score 3/6 (50%). The scorer also reports any false handoff across the full 30-case suite.

To reproduce the mechanical comparison, use two clean checkouts of the tags, copy only `benchmark/workflow.mjs` from v3.1.0 into the v3.0.0 checkout, and run `node benchmark/workflow.mjs` there and `node benchmark/workflow.mjs 3` on v3.1.0. The original version is expected to return exit 1. For a new reviewer run, see [instructions](README.md).
