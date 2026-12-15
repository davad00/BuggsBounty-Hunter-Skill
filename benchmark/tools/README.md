# Three-way, 140-case benchmark

Local Qwen, SmolLM2 and Ergo runs are complete: [results and interpretation](RESULTS.md).

Each case has two independent A/B questions: the [original review question](../ab/README.md) and a new tool question. They share a case ID for scheduling and scoring, not a conversation or necessarily a subject. Both appear in both answer orders in each condition:

| Condition | What the model sees |
|---|---|
| `unaided` | Question, supplied facts and choices |
| `skill` | Same input plus the frozen v3.4.0 entry file ([snapshot](../snapshots/README.md)), not the current `SKILL.md` |
| `tools` | Same as `skill` plus the relevant offline tool observation |

**Tools − skill** measures the added value of the observations. **Skill − unaided** isolates the instructions. **Tools − unaided** measures the entire assisted system. The historical `with` condition already included inspection; it is not a skill-only baseline.

## Run from the source checkout (Node 22+)

```sh
node benchmark/tools/score.mjs --check
```

This runs the companion checks against [their key](key.json) and reports direct tool agreement. It makes no model calls. A perfect result here says nothing about model accuracy.

For fresh inference, use the [pinned llama.cpp and GGUF files](../ab/README.md#reproduce) or sign in to Kiro CLI with access to `amazon-ergo`. Set `KIRO_CLI` to an absolute executable path if needed. Each model runs independently:

```sh
node benchmark/tools/run.mjs qwen dist/qwen.jsonl <llama-server> <model-folder> Vulkan0
node benchmark/tools/run.mjs smollm dist/smollm.jsonl <llama-server> <model-folder> Vulkan0
node benchmark/tools/run.mjs ergo dist/ergo.jsonl --limit 6
node benchmark/tools/run.mjs ergo dist/ergo.jsonl
node benchmark/tools/score.mjs dist/qwen.jsonl dist/smollm.jsonl dist/ergo.jsonl
```

Use `none` for CPU (default) or a device such as `CUDA0`. Pass one or more complete logs to the scorer; add `--json` for raw counts, invalid answers, intervals and fingerprints. Each full model run takes **1,680 scored decisions** (140 cases × 2 questions × 2 orders × 3 conditions), plus any transport retries. Kiro calls use remote credits. `--limit N` caps new calls in any invocation. Repeat the same command without the limit to resume. Use a new log path for a new experiment. Keep the logs outside `dist/` if cleaning build products.

## What is scored

- **Review (140):** the same records, prompts for unaided and inspected answers, inspector and answer key as the original local benchmark. The 40 prose observations use the protocol-checked [saved advisor scores](../ab/runs/text.json) across all models. No Python setup is required.
- **Companion (140):** 40 catalog checks, 12 searches over temporary fictional datasets, 10 privacy checks, 10 proof gates, 10 evidence manifests, 10 finding lints, 6 review preflights, 10 checkpoints, 10 frozen packages, 6 finding status checks, 8 duplicate-root checks and 8 revision migrations. The runner calls the repository CLIs or their exported functions on [fixtures](fixtures.mjs), then supplies compact observations. Each group has equally many yes and no answers.
- **Vectors (40, part of companion):** 10 inventory and family counts, 10 source attributions via search/show, 10 catalog validation edits, 10 offline planner input checks. These measure catalog access and interpretation, including facts unavailable from the entry instructions alone. They do not measure finding real vulnerabilities.
- **Combined:** equally weights review and companion, 560 decisions per condition per model. The vector subset is counted once. These scores are not interchangeable with the historical 140-question results.

The runner selects tools; the model interprets results. Neither the tool's direct score nor the answer key changes a model choice. The benchmark does not evaluate autonomous tool selection, external scanners, installation, or release packaging. The separate [workflow checks](../workflow.mjs) cover signed handoff.

The schedule rotates condition order across models and reverses it on the second pass. Kiro receives plain messages, a fresh temporary working directory and an instruction to use only the supplied text. Detected `[tool]` activity and invalid choices count as wrong. Transient Kiro throttling retries up to five times with backoff; other transport errors stop the run. The scorer rebuilds observations and prompts, and rejects missing, duplicated, reordered or mismatched decisions. Historical logs lack these conditions and cannot be substituted.

The descriptive 95% intervals for tools minus skill reuse the original seeded 10,000-draw bootstrap, resampling case IDs within original review topics and keeping both orders and paired questions together. Per-tool results are descriptive. The fixtures are authored, public and partly templated; gains on them do not establish performance on unseen work.
