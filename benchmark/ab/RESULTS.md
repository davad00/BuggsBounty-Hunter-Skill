# Without skill vs. with skill

**Without skill: 58.39%**

**With skill: 66.61%**

**Change: +8.21 percentage points (95% paired interval +4.11 to +12.50)**

**Improved areas: 5/7**

140 fictional questions, two local models, both option orders. The skill condition includes the actual inspector for 100 structured records and the optional local text advisor on 40 prose questions. [Method](README.md) · [Pre-run plan](PLAN.md)

| Accuracy | Without skill | With skill | Change (points) |
|---|---:|---:|---:|
| All questions | 58.39% | 66.61% | +8.21 |
| Structured records (100) | 52.50% | 64.75% | +12.25 |
| Claims and wording (40) | 73.13% | 71.25% | -1.87 |
| Qwen2.5-1.5B-Instruct Q4_K_M | 64.64% | 83.21% | +18.57 |
| SmolLM2-1.7B-Instruct Q4_K_M | 52.14% | 50.00% | -2.14 |

| Task | Without skill | With skill | Change (points) | Adjusted interval |
|---|---:|---:|---:|---:|
| Claim support | 71.25% | 70.00% | -1.25 | -5.00 to 0.00 |
| Report wording | 75.00% | 72.50% | -2.50 | -8.75 to +3.75 |
| Citation matching | 53.75% | 66.25% | +12.50 | 0.00 to +26.25 |
| CVSS calculation | 53.75% | 56.25% | +2.50 | -6.25 to +11.25 |
| Duplicate references | 53.75% | 71.25% | +17.50 | +6.25 to +28.75 |
| Fix comparisons | 50.00% | 67.50% | +17.50 | -8.75 to +43.75 |
| Review chronology | 51.25% | 62.50% | +11.25 | -10.00 to +32.50 |

Predeclared across-the-board test: **not met**. All seven adjusted lower bounds above zero: **no**. Higher observed accuracy on every individual model–task pair: **no**.

| Change by task (points) | Qwen | SmolLM2 |
|---|---:|---:|
| Claim support | 0.00 | -2.50 |
| Report wording | +2.50 | -7.50 |
| Citation matching | +22.50 | +2.50 |
| CVSS calculation | +12.50 | -7.50 |
| Duplicate references | +35.00 | 0.00 |
| Fix comparisons | +35.00 | 0.00 |
| Review chronology | +22.50 | 0.00 |

| Accounting | Without skill | With skill |
|---|---:|---:|
| Correct choices | 327/560 | 373/560 |
| Invalid choices | 0 | 0 |
| Mean input tokens | 122.8 | 393.4 |
| Cached input tokens (total) | 18437 | 156535 |
| Output tokens (total) | 560 | 560 |
| Median local request, ms | 236.9 | 256.2 |

Local text batch: 9259 ms once, outside the individual request timings.

Intervals resample whole questions with the same two models; topic intervals adjust for seven comparisons. Timing includes in-process diagnostics and uses prefix caching. This is not a global ranking or a test of autonomous tool selection.

Protocol digest: `0540d6577242e4a9592152a5c3737cd0edfd6b423fb44c08282d8164218d89f6`

Key digest: `5e01f75b45e003763b4d842d497a15cb72e5f87cd9dda1400996054ff5d4a31b`

qwen log digest: `8db26af3feb33169145287666aa51d26e315611dab19dd17a470e55cb7dc09fa`

smollm log digest: `18265a34717183b7faf24f643cd62644685571b45c2ae37576afec4bad7b3e67`

text log digest: `bb98da1fdca7ca09d6acb07f3f690bfd57367e95a01bc1d2555177daba9fcb2c`
