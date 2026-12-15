# Three-way tool benchmark results

Fresh local and Ergo inference completed on 2026-12-14.

## Runtime

- Windows x64, Node 24.13.1
- llama.cpp b13171, Vulkan0, NVIDIA GeForce GTX 1060 6GB
- Server SHA-256: `8f3d4c007ce18d85ceb1258030510c4270a4a6d4cc6273a29ac348d4a580f9a9`
- Qwen2.5-1.5B-Instruct Q4_K_M SHA-256: `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`
- SmolLM2-1.7B-Instruct Q4_K_M SHA-256: `decd2598bc2c8ed08c19adc3c8fdd461ee19ed5708679d1c54ef54a5a30d4f33`
- Protocol version: `d5888555a0e0d0ddb6d6090b33c4c724160bc0c8d27cc8dda2eb8bec702b3b6d`
- Key digest: `1fedaaad8ec59a29a2c26099e0b597125855556575377b5ebad67505c3d4988a`
- Ergo runtime: Kiro CLI 3.10.2, `amazon-ergo`, fresh temporary working directory per call
- Raw logs: [qwen.jsonl](results/qwen.jsonl) · [smollm.jsonl](results/smollm.jsonl) · [ergo.jsonl](results/ergo.jsonl)

Reproduce the scores without model inference:

```sh
node benchmark/tools/score.mjs benchmark/tools/results/qwen.jsonl benchmark/tools/results/smollm.jsonl benchmark/tools/results/ergo.jsonl
```

## Combined accuracy

Each condition has 560 decisions per model: 280 review and 280 companion decisions across both option orders.

| Model | Unaided | Skill | Skill + tools | Tools − skill (95% paired interval) | Tools − unaided |
|---|---:|---:|---:|---:|---:|
| Qwen2.5-1.5B | 57.50% (322/560) | 55.00% (308/560) | **74.82% (419/560)** | **+19.82 pp** (+16.43 to +23.39) | +17.32 pp |
| SmolLM2-1.7B | 50.36% (282/560) | 50.00% (280/560) | 50.00% (280/560) | 0.00 pp (0.00 to 0.00) | −0.36 pp |
| Amazon Ergo | 80.71% (452/560) | 82.32% (461/560) | **98.57% (552/560)** | **+16.25 pp** (+12.86 to +19.82) | +17.86 pp |

## Review and companion tracks

| Model / track | Unaided | Skill | Skill + tools | Tools − skill |
|---|---:|---:|---:|---:|
| Qwen review | 64.64% | 61.43% | **83.21%** | +21.79 pp |
| Qwen companion | 50.36% | 48.57% | **66.43%** | +17.86 pp |
| SmolLM2 review | 52.14% | 50.00% | 50.00% | 0.00 pp |
| SmolLM2 companion | 48.57% | 50.00% | 50.00% | 0.00 pp |
| Ergo review | 97.14% | 98.21% | **99.64%** | +1.43 pp |
| Ergo companion | 64.29% | 66.43% | **97.50%** | +31.07 pp |

The `skill` condition here is the frozen v3.4.0 `SKILL.md` only ([snapshot](../snapshots/README.md)). The live entry file has since been rewritten; the [agent benchmark](../agent/RESULTS.md) measures that one. It is not interchangeable with the historical `with` condition, which also included the inspector. The `tools` condition adds those observations.

## Vector-catalog subset

Each condition has 80 decisions per model: 40 vector questions in both option orders.

| Model | Unaided | Skill | Skill + tools | Tools − skill (95% paired interval) |
|---|---:|---:|---:|---:|
| Qwen2.5-1.5B | 50.00% | 46.25% | **80.00%** | **+33.75 pp** (+22.50 to +43.75) |
| SmolLM2-1.7B | 47.50% | 50.00% | 50.00% | 0.00 pp (0.00 to 0.00) |
| Amazon Ergo | 52.50% | 52.50% | **98.75%** | **+46.25 pp** (+31.25 to +62.50) |

## Interpretation limits

- Qwen used the supplied tool observations effectively, including a 33.75-point gain over skill-only on the vector subset.
- Ergo reached 98.57% combined with tools and 98.75% on the vector subset. Its review-track gain over skill-only was only 1.43 points with a paired interval crossing zero (−0.36 to +3.57), while the companion gain was 31.07 points.
- SmolLM2 selected **A for all 560 skill decisions and all 560 tools decisions**. Its 50% scores are a position collapse, not evidence that the tools had no effect.
- No model produced an invalid answer.
- Qwen's skill-only score was 2.50 points below unaided on the combined track. The tool gain is measured against that lower skill baseline; tools versus unaided is the total-system comparison.
- These are authored public fixtures, not a sample of real vulnerabilities or a test of autonomous tool selection. The model interprets tool output; it does not choose tools itself.
- Total recorded request time was 297.1 seconds for Qwen, 340.7 seconds for SmolLM2 and 20,474.2 seconds for Ergo, excluding model loading, fixture setup, throttling backoffs and time between resumes. Ergo encountered service throttling and resumed from exact saved prefixes; no answers were regenerated or discarded.
- Log digests: Qwen `6dac1293bff1e2536b03a1ba7df57a7ef408437f0526007564f25398e818bee5`; SmolLM2 `32c48be7078c92221cb89a86c6d801d67fd8957577301949ebd53b9a6c35db4b`; Ergo `712b1e6f22ccbd4e49e276867444378d4becc6c03da66f3c5f88176c1154754d`.
