# Holdout evidence-review measurements

**Primary comparison: benefit not established under the predeclared rule.**
Revised entry minus unaided: -0.42 percentage points (95% paired case bootstrap interval -4.38 to +3.33).

Two local models × 120 fictional questions × two option orders × three conditions = 1440 choices. These measure prompt-only decisions, not writing a report or using tools. [Plan](PLAN.md) · [Method and limitations](../README.md)

| Model | No skill | Published v3.1 | Revised − none (pp) | Revised entry |
|---|---:|---:|---:|---:|
| Qwen2.5-1.5B-Instruct Q4_K_M | 81.25% | 75.00% | -2.08 | 79.17% |
| SmolLM2-1.7B-Instruct Q4_K_M | 60.83% | 61.25% | +1.25 | 62.08% |
| Pooled | 71.04% | 68.13% | -0.42 | 70.63% |

| Decision type | No skill | Published v3.1 | Revised − none (pp) | Revised entry |
|---|---:|---:|---:|---:|
| Claim support | 60.42% | 59.38% | +1.04 | 61.46% |
| Citation selection | 78.13% | 76.56% | -1.56 | 76.56% |
| Report wording | 81.25% | 71.88% | -3.13 | 78.13% |
| Severity rules | 67.19% | 59.38% | -4.69 | 62.50% |
| Duplicate triage | 70.31% | 70.31% | -1.56 | 68.75% |
| Fix comparisons | 68.75% | 68.75% | +1.56 | 70.31% |
| Handoff | 76.56% | 75.00% | +4.69 | 81.25% |

| Paired contrast | Difference (pp) | 95% interval (pp) | Better / tied / worse cases |
|---|---:|---:|---:|
| Published − none | -2.92 | -7.50 to +1.67 | 28 / 54 / 38 |
| Candidate − none | -0.42 | -4.38 to +3.33 | 30 / 61 / 29 |
| Candidate − published | +2.50 | -1.04 to +6.04 | 28 / 74 / 18 |

## Reliability and cost

| Metric | No skill | Published v3.1 | Revised entry |
|---|---:|---:|---:|
| Correct choices | 341/480 | 327/480 | 339/480 |
| Correct in both orders | 116/240 | 116/240 | 118/240 |
| Same conclusion after swapping choices | 131/240 | 145/240 | 137/240 |
| Invalid choices | 0 | 0 | 0 |
| Incorrectly accepted claims | 26/48 | 28/48 | 25/48 |
| Missed supported claims | 12/48 | 11/48 | 12/48 |
| Incorrectly accepted handoffs | 13/32 | 15/32 | 9/32 |
| Missed supported handoffs | 2/32 | 1/32 | 3/32 |
| Incorrectly accepted merges | 10/32 | 10/32 | 11/32 |
| Missed supported merges | 9/32 | 9/32 | 9/32 |
| Incorrectly accepted fix results | 6/32 | 6/32 | 7/32 |
| Missed supported fix results | 14/32 | 14/32 | 12/32 |
| Mean full input tokens per choice | 80.4 | 1165.4 | 456.9 |
| Total input tokens (of which cached) | 38570 (15581) | 559370 (532017) | 219290 (195164) |
| Output tokens | 480 | 480 | 480 |
| Median / p95 request time, ms | 82.3 / 87.8 | 99.7 / 109.4 | 86.8 / 96.1 |

Timing includes prefix reuse on the local server. It does not measure cold prompts or hosted costs. Domain results and secondary contrasts are exploratory.

Protocol SHA-256: `24beece9ae3777156bd597f85ef9f46d33d44ac6dfa355753f28e054b73ed525`

Answer key digest: `1e5e42c4d38a9ad4a63a65096f5a56f329391ff24be355754834271880b2a1a2`

qwen log digest: `6fec15faf530cdd17a43915ba960d533a649f0dd63c1bb417a47622f93da2430`

smollm log digest: `13e5e1d4ae08f1f6da249fb8720b35cb7f2bbdfb9a534b99a11a8b559aa9f88b`
