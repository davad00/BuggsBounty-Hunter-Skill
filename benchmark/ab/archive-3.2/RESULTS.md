# Without skill vs. with skill

**Without skill: 58.13%**

**With skill: 67.29%**

**Change: +9.17 percentage points (95% paired interval +5.21 to +13.33)**

120 fictional questions, two local models, both option orders. The skill condition includes its actual local inspection results on 80 structured records. The remaining 40 use the entry instructions alone. [Method](README.md) · [Pre-run plan](PLAN.md)

| Accuracy | Without skill | With skill | Change (points) |
|---|---:|---:|---:|
| All questions | 58.13% | 67.29% | +9.17 |
| Structured records (80) | 50.31% | 65.94% | +15.63 |
| Judgment only (40) | 73.75% | 70.00% | -3.75 |
| Qwen2.5-1.5B-Instruct Q4_K_M | 62.50% | 79.17% | +16.67 |
| SmolLM2-1.7B-Instruct Q4_K_M | 53.75% | 55.42% | +1.67 |

| Task | Without skill | With skill | Change (points) |
|---|---:|---:|---:|
| Claim support | 62.50% | 58.75% | -3.75 |
| Report wording | 85.00% | 81.25% | -3.75 |
| Citation matching | 59.38% | 62.50% | +3.13 |
| CVSS calculation | 40.63% | 85.94% | +45.31 |
| Duplicate references | 51.56% | 75.00% | +23.44 |
| Fix comparisons | 50.00% | 53.13% | +3.13 |
| Review chronology | 50.00% | 53.13% | +3.13 |

| Accounting | Without skill | With skill |
|---|---:|---:|
| Correct choices | 279/480 | 323/480 |
| Invalid choices | 0 | 0 |
| Mean input tokens | 118.4 | 400.2 |
| Cached input tokens (total) | 15462 | 144690 |
| Output tokens (total) | 480 | 480 |
| Median local request, ms | 237.0 | 249.4 |

The interval resamples whole questions, not individual model responses. Task and model breakdowns are descriptive. Timing includes in-process inspection and uses prefix caching. This is not a global ranking or a test of autonomous tool selection.

Protocol digest: `2f407a5fd0d3e12c9185b80687bb2a92fff1a616220bbc491711264beaa5754a`

Key digest: `7dc0dc9905767b20140e01c9bb7313164515573ba2dc23627644b08842a3ab48`

qwen log digest: `59a15407fefc4bfddb3c22ce029ea65c77b1f22243b6904fb6dadc7138bef1cd`

smollm log digest: `75df839067713305038f7d615ee3990a1a88dbcb6e0435ecd102b3d05755ff40`
