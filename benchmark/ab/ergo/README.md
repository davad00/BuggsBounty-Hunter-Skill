# Amazon Ergo through Kiro CLI

This is the same A/B protocol as the [local model comparison](../README.md), run with Amazon Ergo (`amazon-ergo` in Kiro CLI) instead of Qwen2.5 or SmolLM2. It uses the same 140 questions, key, option swaps, text advisor scores and scoring rules.

## Result

| Topic | Without skill | With skill |
|---|---:|---:|
| Overall (280 choices) | 98.57% (276/280) | 100.00% (280/280) |
| CVSS | 90.00% (36/40) | 100.00% (40/40) |
| Other six topics | 100% | 100% |

The overall change is +1.43 points, with a 95% interval of 0.00 to 3.21. The [pre-run rule](../PLAN.md) requires every topic to improve and a positive lower bound. This run meets neither. Ergo already scores 100% in six topics without the skill, so the benchmark cannot show a larger gain for this model. All four misses without the skill were CVSS scores, which the offline calculator settles directly.

Full per-topic scores: [results/ergo-score.md](results/ergo-score.md). Raw answers: [results/ergo.jsonl](results/ergo.jsonl).

## What differs from the local runs

- **Effort level.** Ergo in Kiro CLI offers no effort settings, so the model default ran.
- **Prompt wrapper.** Kiro is a chat agent, not a raw completion model. Each call sent the same system and task text as plain messages, with one added line in both conditions: "Do not use any tools or read any files." Kiro adds its own system prompt, which the local runs did not have.
- **Historical limitation.** The saved stderr for unaided `S20` in round 0 shows a tool writing and removing a temporary calculation script. The published score includes that answer. The [three-way benchmark](../../tools/README.md) scores detected extra tool activity as invalid.
- **Sandboxing.** Each call ran in an empty temporary directory, so no workspace files were visible to the model.
- **Text advisor.** The 40 prose cases reused the saved scores in `benchmark/ab/runs/text.json`. The protocol hash matched, so the advisor did not run again.
- **Scorer.** `score.mjs` reimplements the repo's `compare.mjs`, because that script requires both local models. It uses the same key, option mapping and seeded bootstrap. Its intervals may differ slightly from `compare.mjs`.
- **Invalid answers.** Any reply that was not a final line of exactly `A` or `B` counted as wrong. No call produced an invalid answer.
- **Cost.** About 182 Kiro credits for 560 calls, run one at a time.

## Reproduce

Requires Kiro CLI signed in with access to `amazon-ergo`. Set `KIRO_CLI` if the executable is not on PATH.

```text
node benchmark/ab/ergo/run.mjs --out benchmark/ab/ergo/results/ergo.jsonl
node benchmark/ab/ergo/score.mjs benchmark/ab/ergo/results/ergo.jsonl --md benchmark/ab/ergo/results/ergo-score.md
```

The runner skips rows already in the output file, so an interrupted run resumes. Calls are serial because parallel calls hit Kiro's rate limit.
