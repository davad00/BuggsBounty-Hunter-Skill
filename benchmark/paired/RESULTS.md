# Paired evidence-review measurements

**Primary comparison: benefit not established under the predeclared rule.**
Published minus unaided: -5.00 percentage points (95% paired case bootstrap interval -9.17 to -0.63).

Two local models × 120 fictional questions × two option orders × three conditions = 1440 choices. These measure prompt-only decisions, not writing a report or using tools. [Plan](PLAN.md) · [Method and limitations](README.md)

| Model | No skill | Published v3.1 | Difference (pp) | Compact candidate |
|---|---:|---:|---:|---:|
| Qwen2.5-1.5B-Instruct Q4_K_M | 81.67% | 71.67% | -10.00 | 83.75% |
| SmolLM2-1.7B-Instruct Q4_K_M | 56.67% | 56.67% | 0.00 | 67.50% |
| Pooled | 69.17% | 64.17% | -5.00 | 75.63% |

| Decision type | No skill | Published v3.1 | Difference (pp) | Compact candidate |
|---|---:|---:|---:|---:|
| Claim support | 53.13% | 50.00% | -3.13 | 57.29% |
| Citation selection | 70.31% | 67.19% | -3.13 | 81.25% |
| Report wording | 84.38% | 70.31% | -14.06 | 87.50% |
| Severity rules | 68.75% | 67.19% | -1.56 | 71.88% |
| Duplicate triage | 71.88% | 70.31% | -1.56 | 78.13% |
| Fix comparisons | 70.31% | 71.88% | +1.56 | 84.38% |
| Handoff | 73.44% | 59.38% | -14.06 | 78.13% |

| Paired contrast | Difference (pp) | 95% interval (pp) | Better / tied / worse cases |
|---|---:|---:|---:|
| Published − none | -5.00 | -9.17 to -0.63 | 25 / 54 / 41 |
| Candidate − none | +6.46 | +2.71 to +10.21 | 43 / 58 / 19 |
| Candidate − published | +11.46 | +7.08 to +15.83 | 55 / 49 / 16 |

## Reliability and cost

| Metric | No skill | Published v3.1 | Compact candidate |
|---|---:|---:|---:|
| Correct choices | 332/480 | 308/480 | 363/480 |
| Correct in both orders | 114/240 | 107/240 | 144/240 |
| Same conclusion after swapping choices | 136/240 | 146/240 | 165/240 |
| Invalid choices | 0 | 0 | 0 |
| Incorrectly accepted claims | 31/48 | 35/48 | 25/48 |
| Missed supported claims | 14/48 | 13/48 | 16/48 |
| Incorrectly accepted handoffs | 14/32 | 26/32 | 12/32 |
| Missed supported handoffs | 3/32 | 0/32 | 2/32 |
| Incorrectly accepted merges | 8/32 | 13/32 | 8/32 |
| Missed supported merges | 10/32 | 6/32 | 6/32 |
| Incorrectly accepted fix results | 7/32 | 9/32 | 4/32 |
| Missed supported fix results | 12/32 | 9/32 | 6/32 |
| Mean full input tokens per choice | 79.8 | 1164.8 | 360.3 |
| Total input tokens (of which cached) | 38304 (15583) | 559104 (531984) | 172944 (149344) |
| Output tokens | 480 | 480 | 480 |
| Median / p95 request time, ms | 83.0 / 87.8 | 99.7 / 109.5 | 85.7 / 93.8 |

Timing includes prefix reuse on the local server. It does not measure cold prompts or hosted costs. Domain results and compact-prompt contrasts are exploratory.

Protocol SHA-256: `939f01b51a65a2e6e949e7d7c3a8dce63b6aff0173d104e3b0bae2a20a1155cb`

Answer key digest: `bf749e053becda60067da75de75a2e53fa23f2c35ee8f825b2f0d53024c927fc`

qwen log digest: `8a9b073fce4082af999d3dd3acf2cc30f1f9fef4f360e817cd21273ac797faae`

smollm log digest: `e54aef9722c95cee5005f74806388ea9bc300e751a83b86f31b3a56373f5ffab`
