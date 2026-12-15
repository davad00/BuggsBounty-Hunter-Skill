# Without skill vs. with skill

| Without skill | With skill | Difference |
|---:|---:|---:|
| 58.39% | **66.61%** | **+8.21 percentage points** |

The paired 95% interval was +4.11 to +12.50 points. Five of seven areas improved. Claim support and report wording declined. SmolLM2 selected A on every assisted trial, scoring 50% because the two passes reversed all choices.

```sh
node benchmark/compare.mjs
```

One command, two scores. It recomputes the comparison from the saved responses without downloading a model.

Both conditions use the same 140 questions, evidence, answer options, models and decoding settings. Each question is repeated with the answers swapped. **With skill** includes the actual instructions and local checks, including the optional text advisor. **Without skill** uses the model alone.

## All benchmarks

| Benchmark | Asks | Models | Verify |
|---|---|---|---|
| [`ab`](ab/README.md) | Does the skill plus inspector help a model pick the supported answer? (140 questions) | Qwen, SmolLM2, Ergo | `node benchmark/compare.mjs --check` |
| [`tools`](tools/README.md) | How much comes from the instructions and how much from tool results? Adds 140 tool questions, 40 on the vector catalog | Qwen, SmolLM2, Ergo | `node benchmark/tools/score.mjs --check` |
| [`agent`](agent/README.md) | Does a real agent, given a natural-language request, use the right tool, cite real lines, abstain when it should and resist injected instructions? 69 cases, 20 held out | 5 models | `node benchmark/agent/score.mjs --check` |
| [`workflow.mjs`](workflow.mjs) | Do the signed-handoff checks permit and block the right cases? (22 scenarios, no model) | none | `node benchmark/workflow.mjs` |

The `ab` and `tools` benchmarks read a frozen copy of the v3.4.0 entry file from [`snapshots`](snapshots/README.md), so their published scores stay reproducible while `SKILL.md` changes. Only the `agent` benchmark measures the current `SKILL.md`. Its main finding is that most of the gain over an unaided agent comes from the answer format, and the skill's extra gain is not statistically clear. See [its results](agent/RESULTS.md).

[See the results](ab/RESULTS.md) · [Inspect the method or run it again](ab/README.md)
