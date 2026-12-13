# Does the entry prompt help?

These two studies put the same models through the same tasks **with and without the skill text**. The holdout tests an updated entry on new questions after the exploratory study. Each study uses 120 different questions. Do not pool their results: the treatments differ.

**Neither study demonstrated a general accuracy gain.** On the first set the published entry lost 5.00 percentage points versus no skill. A shorter experimental prompt gained 6.46 points in a secondary comparison. On a separate set, the proposed entry including metadata and a workflow link did not confirm a gain. Changes in both the prompt and the questions prevent attributing this difference to any one factor.

| New 120-case set | No skill | v3.1 | Proposed entry |
|---|---:|---:|---:|
| Correct choices (both models and both orders) | 341/480 | 327/480 | 339/480 |
| Accuracy | 71.04% | 68.13% | 70.63% |
| Incorrectly permitted handoffs | 13/32 | 15/32 | 9/32 |
| Valid handoffs missed | 2/32 | 1/32 | 3/32 |

The revised entry's primary difference was **−0.42 points** (95% paired interval −4.38 to +3.33). It improved on SmolLM2 by 1.25 points but declined on Qwen by 2.08 points versus no skill. Its difference versus v3.1 was +2.50 points (−1.04 to +6.04). Neither comparison establishes superiority. The revision met the aggregate error-count conditions but failed the positive-interval and both-model criteria. It remains an experiment, not the default. These are model choices on fictional handoff questions, not outcomes of the actual signed CLI check.

| Study | Primary contrast | Frozen before inference | Results |
|---|---|---|---|
| First | Published v3.1 minus no skill | [Plan](PLAN.md) · [commit](https://github.com/davad00/BuggsBounty-Hunter-Skill/commit/a31c9607a9cb3d99efb7416b09a413543f628ca8) | [First study](RESULTS.md) |
| Holdout | Revised entry minus no skill | [Plan](holdout/PLAN.md) · [commit](https://github.com/davad00/BuggsBounty-Hunter-Skill/commit/5b0bee83530622c977ceace22f6cfd2f3d15c475) | [Holdout](holdout/RESULTS.md) |

## Inspect or reproduce the calculations

From the repository root, with Node 22+:

```text
node benchmark/paired/compare.mjs --check
node benchmark/paired/compare.mjs --holdout --check
node benchmark/paired/compare.mjs --markdown
node benchmark/paired/compare.mjs --csv
node benchmark/paired/compare.mjs
node --test tests/paired.test.mjs
```

`--check` verifies the report against the saved choices. No model download is needed to recalculate the scores. Plain JSON output includes per-model, per-domain and per-case results. `--csv` emits one row per choice in the original option numbering (0 or 1; blank for invalid), suitable for independent analysis. The tests use synthetic controls to catch position bias, incomplete logs, treating repetitions as independent cases, and unsafe gains in aggregate accuracy.

### Conditions

| Arm | Instructions before the shared task |
|---|---|
| `none` | No added text. The same basic instruction and question as both other arms. |
| `published` | Frozen [v3.1.0 entry text](published.md), including the YAML header. The v3.0.0 entry was identical. |
| `candidate` | [Compact decision guide](candidate.md) written before inference. This is an experimental alternative, not a released skill version. |

With `--holdout` the third arm uses the [revised entry](holdout/candidate.md), including frontmatter and a workflow link, instead of the exploratory compact guide. The other two arms stay unchanged. The primary assessment switches to that revised entry versus no skill. To qualify for promotion it must also improve pooled accuracy versus v3.1 without increasing aggregate false claim acceptance or unsafe handoffs against either comparator.

The [questions](items.json) and [holdout questions](holdout/items.json) are ordinary fictional records, not evaluations of a real system. Each row is `[id, question, option0, option1]`. The separate [key](labels.json) and [holdout key](holdout/labels.json) give the correct zero-based option for each topic in numeric case order. Topic letters are **E**vidence support, **C**itation, **R**eport wording, **S**everity, **D**uplicate, **F**ix and **P**ackage. The models receive neither IDs nor the key. The scorer does not judge prose or use another model's opinion.

Questions are interleaved in a fixed pseudorandom order per round. All three arms see identical question and option order within that round. Every item reverses A/B in the second round. Each inference receives a fresh prompt without past answers. A model always choosing A will score 50% yet never get a question right in both orders.

### Raw measurements

The [Qwen log](runs/qwen.json) and [SmolLM2 log](runs/smollm.json), and the matching [Qwen holdout](holdout/runs/qwen.json) and [SmolLM2 holdout](holdout/runs/smollm.json) logs, contain six blocks each: two rounds by three arms. Within each block a row is:

```text
[case ID, A or B or ?, total input tokens, cached input tokens, output tokens, wall time in ms]
```

The scorer validates model digests, prompt protocol, case order, coverage and accounting. `?` is an invalid choice and counts as wrong. A block's order is checked against `models` in [protocol.mjs](protocol.mjs). Regenerating the exact prompts also reconstructs which option was shown first. `protocolHash` covers rendered prompts, model definitions, ordering and decoding settings. The answer key has a separate digest. These are reproducibility checks, not authenticated hardware attestations.

### Statistics

For each question, average the four correctness indicators (two orders × two models) per arm. Subtract the two arm averages for that question. Average those 120 paired differences, weighting questions equally, to get the change in percentage points. Resample the 120 differences **by question within each topic**, preserving the original topic counts. The interval is the nearest-rank 2.5th and 97.5th percentiles of 10,000 bootstrap draws with xorshift32 seed `0x6a09e667`. Model and domain breakdowns and both compact-prompt comparisons are secondary.

`consistent` means the selected conclusion stayed the same when the letters were reversed, even if it was wrong. False accepts and misses are reported against their respective negative and positive counts in each domain. The primary claim requires a positive interval, positive change on both models, and no aggregate increase in accepting unsupported claims or permitting a blocked handoff. The latter two conditions matter because a model that agrees more often can look better on some tasks while making riskier decisions on others.

## Run new local inference

Use the exact binary build and weights to minimize variation. The original run used Windows x64, Node 24.13.1, an NVIDIA GeForce GTX 1060 6 GB with Vulkan, and the Windows Vulkan x64 build of [llama.cpp b13171](https://github.com/ggml-org/llama.cpp/releases/tag/b13171). No model weights or executable binaries are bundled.

1. Extract a compatible `llama-server` distribution with its libraries. The original executable SHA-256 is `8f3d4c007ce18d85ceb1258030510c4270a4a6d4cc6273a29ac348d4a580f9a9`.
2. Save the pinned Q4_K_M GGUF files as `qwen.gguf` and `smollm.gguf` in a separate folder. [protocol.mjs](protocol.mjs) lists the immutable model URLs and required SHA-256 hashes. Total model size is about 2.2 GB. Respect the upstream licenses.
3. Use a new output directory. Run from the checkout:

```text
node benchmark/paired/run.mjs <llama-server-path> <model-folder> <new-output-folder> Vulkan0
node benchmark/paired/compare.mjs <new-output-folder> --markdown
```

Append `--holdout` to **both** commands to repeat the second study in a different output folder. Use the frozen study inputs for reproduction and a fresh question set for future prompt evaluation.

`none` as the final **device** argument selects CPU inference; `CUDA0` selects a compatible CUDA build. The runner hashes the inputs, starts one loopback-only offline server at a time with a fresh access key, requests a single constrained letter, saves complete model logs and stops the server. Each model has a separate unscored warm-up. The server can reuse identical prompt prefixes. Latency includes the local HTTP round trip but excludes startup, file hashing, model loading and warm-up. Cached tokens are part of the full input count. Device and implementation differences may affect timing and even individual choices.

## What this cannot establish

This is a controlled **prompt-only** test on two small quantized instruction models. It tests recognition of the better of two alternatives. Choosing a citation does not demonstrate accurate free-form citation generation; choosing wording does not measure the quality of a complete written report. No filesystem tools, dynamic reference loading, external services or human reviewer are available to the models. The examples were authored for this study, related concepts recur, and there was no independent human reannotation. The interval describes variation across these cases, not across the population of models or real projects. Future prompt changes need new, independently reviewed holdout cases.
