## Does the prompt improve evidence-review decisions?

**We did not establish an accuracy gain.** Two local models made 2,880 constrained choices across 240 fictional questions, three conditions and both option orders. Each study's prompts, key and success criteria were committed before inference.

| Study | Unaided | Published v3.1 | Experimental |
|---|---:|---:|---:|
| First 120 questions | 69.17% | 64.17% | 75.63% (compact guide) |
| New 120 questions | 71.04% | 68.13% | 70.63% (revised entry) |

The revised entry's difference from unaided was −0.42 percentage points (95% paired bootstrap interval −4.38 to +3.33). It reduced incorrectly accepted handoffs on the second set while missing more valid ones. It did not meet the criteria for promotion.

This is a **data release** for a prompt-only study, not a skill upgrade. It does not measure the quality of free-form reports or the effectiveness of the workflow tools. [Current skill release](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/tag/v3.1.0) · [Methods, results and limitations](https://github.com/davad00/BuggsBounty-Hunter-Skill/tree/paired-study-1/benchmark/paired)

The study ZIP includes question banks, answer keys, raw responses, protocols, scoring code and tests. The CSVs contain one row per choice. No weights or inference executables are included. Extract the ZIP and run with Node 22+:

```text
node benchmark/paired/compare.mjs --check
node benchmark/paired/compare.mjs --holdout --check
node --test tests/paired.test.mjs
```
