# Without skill vs. with skill

Run `node benchmark/compare.mjs` from the source checkout for the comparison. It scores the saved responses offline. `--check` verifies the [published results](RESULTS.md); `--csv` gives one row per response. `--json` includes each model's result on every task.

## What changed between the two conditions?

**Without skill:** model, common task instruction, supplied source or record, question and choices.

**With skill:** identical inputs, plus the shipped [entry instructions](../../SKILL.md) and one read-only inspection. For 100 structured records, the [inspector](../../scripts/lib/inspect.mjs) compares the actual fields, dates or scores. For 40 prose records, the optional [text advisor](../../references/inspection.md#optional-text-advice) checks the statement or ranks the proposed sentences against their source.

This measures a tool-assisted system, including an additional local language classifier, against the same two unaided language models. The runner invokes the checker for the model. Some checks can settle the question directly. It does not test whether an agent finds the right tool on its own, whether a prompt alone helps, or how well an agent writes a complete report.

## Rules fixed before the run

The [protocol, inputs and key](https://github.com/davad00/BuggsBounty-Hunter-Skill/commit/0f110ca7b61cafcf0e734ea42f34238132dd57b5) were published before inference. Earlier development records are excluded.

- **140 fictional questions:** 20 per topic, with correct answers balanced between positions. Each model answers each question in both option orders under each condition. The 1,120 choices are **140 paired cases**. The test is authored, not independently sampled or adjudicated. All 20 CVSS scores also matched `@pandatix/js-cvss` 0.4.4.
- **Inputs:** the [key](key.json) is available to the scorer only. For wording, the advisor receives the text of the proposed drafts in lexical order, without A/B positions. It can decline to recommend a draft. It never receives the correct choice. Neither the inspector nor the scorer overrides any model selection.
- **Models:** Qwen2.5-1.5B-Instruct and SmolLM2-1.7B-Instruct, both Q4_K_M. The two passes reverse both answer positions and condition order. All responses use a fresh ChatML prompt, greedy one-letter A/B decoding, no prior answers, no feedback, no retries by outcome. Invalid choices count as wrong. Incomplete or mismatched logs fail validation.
- **Statistics:** average the four paired differences for each question, then average questions equally. Resample whole questions within each topic 10,000 times with a fixed seed. Report a descriptive percentile 95% interval overall and Bonferroni-adjusted intervals across the seven topics (tail probability `0.025/7`). The [pre-run rule](PLAN.md) requires each topic and both models overall to rise and the overall interval to exclude zero. This is distinct from improvement on every model–topic pair, or every topic interval excluding zero. No worldwide ranking is measured.
- **Cost:** prefix caching enabled, including cached tokens in full input counts. Timings include prompt assembly, in-process checking and loopback inference but not model loading or warm-up. The once-per-study text batch is measured separately and reused across models and orders. The reference machine used Windows x64, Node 24, a GTX 1060 and CPU text inference.

## Reproduce

The raw [Qwen](runs/qwen.json) and [SmolLM2](runs/smollm.json) logs store case ID, chosen letter, full input tokens, cached input tokens, output tokens and elapsed milliseconds. [Text scores](runs/text.json) are saved separately so the scorer can reconstruct the actual prompts without installing model files. Replaying checks does not call an external service.

For new inference, set up the [optional text checker](../../references/inspection.md#optional-text-advice). Extract [llama.cpp b13171](https://github.com/ggml-org/llama.cpp/releases/tag/b13171) with its runtime libraries. Save the pinned [Qwen](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf) and [SmolLM2](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF/resolve/2d4a76a30b4af41ecd395c35725ac11688d4cfe4/smollm2-1.7b-instruct-q4_k_m.gguf) weights as `qwen.gguf` and `smollm.gguf`. The runner verifies both hashes. The output folder must not already exist.

```text
node benchmark/ab/run.mjs <llama-server> <model-folder> <new-log-folder> Vulkan0
node benchmark/compare.mjs <new-log-folder>
```

Use `none` as the final device argument for CPU inference. The model files and server binaries are not included. Scores may vary by hardware or runtime. These are public test questions; use new ones when evaluating later changes.
