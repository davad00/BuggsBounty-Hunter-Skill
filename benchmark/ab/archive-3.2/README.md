# How to reproduce the comparison

**Archived v3.2 study.** Use the [v3.2.0 checkout](https://github.com/davad00/BuggsBounty-Hunter-Skill/tree/v3.2.0) for the commands and original paths below. The main branch runs the current comparison.

Run `node benchmark/compare.mjs` from the repository root for the two scores, or add `--check` to verify the published table. Node 22+ is sufficient. `--json` provides breakdowns and input digests. `--csv` exports all responses. No downloads or inference are needed to verify existing measurements.

The [plan](PLAN.md), [inputs](cases.json), [answer key](key.json) and [test conditions](https://github.com/davad00/BuggsBounty-Hunter-Skill/blob/v3.2.0/benchmark/ab/protocol.mjs) were [published before inference](https://github.com/davad00/BuggsBounty-Hunter-Skill/commit/88f4b3167f37d05c2991b54c7a3b0003964bed2a).

## Exactly two conditions

1. **Without skill:** the model receives the fictional record, question, two choices and a shared instruction to choose A or B.
2. **With skill:** the same model sees the same inputs plus the [actual entry file](https://github.com/davad00/BuggsBounty-Hunter-Skill/blob/v3.2.0/SKILL.md). On 80 typed records the harness also calls the [shipped inspector](https://github.com/davad00/BuggsBounty-Hunter-Skill/blob/v3.2.0/scripts/lib/inspect.mjs) and supplies its factual diagnostics. It receives only the record. On 40 prose questions there is no helper output.

This tests a model using a tool-assisted workflow against an unaided model. The baseline does not receive a calculator or equivalent checker. A correct calculation can settle a question directly. Do not attribute the difference to instructions alone. Models do not need to discover a command, operate on files, write a report or approve anything in this test.

## What was measured

There are 120 new fictional questions. Claim support and report wording have 20 each. Citation matching, CVSS scores, duplicate references, three-run fix evidence and review chronology have 16 each. All 16 CVSS labels also matched a separate implementation (`@pandatix/js-cvss` 0.4.4). The table in [RESULTS.md](RESULTS.md) shows every topic. These authored cases test a narrow set of repeated rules and do not establish general model quality or a percentile ranking.

Two quantized local instruction models answer in both option orders. The second pass reverses every choice. The condition order alternates by model and round. There is no prior conversation, feedback or tool access beyond the explicitly supplied inspector output. The separate scorer reads the answer key; the inference runner does not.

- The [Qwen log](runs/qwen.json) and [SmolLM2 log](runs/smollm.json) contain `[case ID, letter, input tokens, cached tokens, output tokens, request milliseconds]`. `?` counts as incorrect. Missing, mismatched and duplicate rows invalidate a run.
- Each case contributes equally. Both models and both option orders stay together for the with-minus-without difference. The descriptive 95% interval uses 10,000 paired bootstrap resamples of whole cases within each topic, xorshift32 seed `0x8ac25177`, nearest-rank 2.5th and 97.5th percentiles. The 960 decisions are not 960 independent cases.
- Timings include in-process inspection and a local HTTP round trip with prefix caching, excluding startup, model loading and one warm-up question. Input totals include cached tokens. Timings are machine-specific.

## Run fresh inference

Use the pinned model files and llama.cpp build in [the local runtime instructions](../../paired/README.md#run-new-local-inference). Save weights as `qwen.gguf` and `smollm.gguf`. The runner verifies their SHA-256 hashes before starting a loopback-only server. Use an empty destination that does not yet exist:

```text
node benchmark/ab/run.mjs <llama-server-path> <model-folder> <new-output-folder> Vulkan0
node benchmark/compare.mjs <new-output-folder>
```

Use `none` for CPU inference with a compatible build. Results can vary by backend. The published run used llama.cpp b13171 on Windows x64 and a GTX 1060 6 GB. Models, server binaries and private review material are excluded from the repository.
