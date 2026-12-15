<div align="center">

<img src="review-desk/desk/mark.svg" width="68" alt="">

# BuggsBounty

**Offline evidence review for bug bounty reports**

Check a claim against its source, compare fixes, and prepare a report for independent review.

[![Release](https://img.shields.io/github/v/release/davad00/BuggsBounty-Hunter-Skill?color=087f73&label=Download)](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest)
[![Node](https://img.shields.io/badge/Node.js-22%2B-28754e)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-475569)](LICENSE)

[**Install**](#install) · [Download ZIP](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest/download/buggsbounty-hunter-skill.zip) · [Quick start](#quick-start) · [Benchmark](#benchmark) · [Review desk](review-desk/START-HERE.md)

</div>

## Install

### Vercel Skills CLI

Choose one command. The [Vercel `skills` CLI](https://github.com/vercel-labs/skills) asks which agents to install into. `--skill` selects the main skill from this repository. The CLI requires **Node.js 22.20+**.

```sh
# npm / npx
npx skills add davad00/BuggsBounty-Hunter-Skill --skill buggsbounty-hunter-skill

# Bun / bunx
bunx skills add davad00/BuggsBounty-Hunter-Skill --skill buggsbounty-hunter-skill

# pnpm
pnpm dlx skills add davad00/BuggsBounty-Hunter-Skill --skill buggsbounty-hunter-skill
```

<details>
<summary><strong>Pick agents, install globally, update or remove</strong></summary>

```sh
# Preview available skills
npx skills add davad00/BuggsBounty-Hunter-Skill --list

# Install for selected agents in the current project
npx skills add davad00/BuggsBounty-Hunter-Skill --skill buggsbounty-hunter-skill -a claude-code codex

# Install globally for Kiro CLI with copies instead of symlinks
npx skills add davad00/BuggsBounty-Hunter-Skill --skill buggsbounty-hunter-skill -a kiro-cli -g --copy

# Manage a project installation
npx skills list
npx skills update buggsbounty-hunter-skill
npx skills remove buggsbounty-hunter-skill
```

Use `npx skills list -g` for global installations. You can replace `npx skills` with `bunx skills` or `pnpm dlx skills` in these commands.

</details>

### ZIP or Git

For the compact release, [download the ZIP](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest/download/buggsbounty-hunter-skill.zip) and extract the whole `buggsbounty-hunter-skill/` folder into your agent’s skills directory.

<details>
<summary><strong>Manual Git installation by agent</strong></summary>

Choose one destination for the full repository:

```sh
# Codex or Cursor · current project
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill.git .agents/skills/buggsbounty-hunter-skill

# Claude Code · user-wide
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill.git ~/.claude/skills/buggsbounty-hunter-skill

# Kiro · user-wide (also works in PowerShell)
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill.git "$HOME/.kiro/skills/buggsbounty-hunter-skill"
```

Update a Git installation with `git pull --ff-only` from its folder.

</details>

## Quick start

Reload your agent. Run these commands from the installed folder containing [SKILL.md](SKILL.md) and `scripts/`. Find it with `npx skills list` if you used the CLI. The core checks use Node.js 22+ and need no API key. Python and `uv` are only needed for [optional text advice](#compare-text-locally).

```sh
node scripts/finding.mjs example ../bb-example
node scripts/finding.mjs status ../bb-example
```

Open `../bb-example/REPORT.md` and compare it with `../bb-example/evidence/counts.txt`. The difference between an observation and an unsupported conclusion looks like this:

| Statement | Assessment |
|---|---|
| “The export contains seven entries instead of eight.” | **Observed.** The counts are on lines 2–4. |
| “An entry was permanently deleted.” | **Unverified.** The record says nothing about the original storage. |

Try asking your agent:

> Review these redacted records. Cite the exact lines behind each claim, identify conflicting evidence, and suggest the narrowest wording the evidence supports.

## Attack-vector discovery

The skill includes an offline discovery system for authorized research: a **1,250-item catalog** of attack-vector hypotheses across 25 families, plus a mechanism for generating target-specific candidates and new variants. Each item has preconditions, a safe check, positive signal, control, kill condition and source references. Entries are hypotheses, not pre-validated findings or permission to test.

```sh
node scripts/vectors.mjs stats
node scripts/vectors.mjs search "tenant graphql"
node scripts/vectors.mjs plan --scope "local lab policy" --environment local --features object-ids,multi-tenant,graphql --limit 25
```

Read [the discovery mechanism](references/attack-vector-discovery.md), [the full itemized catalog](references/attack-vectors.md) and [the 44-source research register](references/attack-vector-sources.md). The planner never contacts a target. Promote a candidate only after scope, reachability, a discriminating control and recorded evidence.

## Optional datasets

Use the local reference library to compare a draft with published reports, find related writeups and check for prior disclosures. These tools are in the **full repository**, not the standalone ZIP. If you installed via Vercel Skills, use `npx skills list` to locate the folder containing `scripts/setup-data.mjs`.

| Source | Local reference material |
|---|---|
| [HackerOne disclosed reports](https://github.com/reddelexc/hackerone-reports) | About 15,000 report titles, program names, links, weaknesses and bounty amounts |
| [BugBounty Hunter v1](https://huggingface.co/datasets/0xn0cta/bugbounty-hunter-v1) | About 4,200 writeup links, 460 tool references and 4,000 filtered excerpts |

### Download and index

From the repository root, choose one command. Full setup needs Node.js, `tar`, internet access and about 73 MB of downloads.

```sh
node scripts/setup-data.mjs                  # Both datasets
node scripts/setup-data.mjs --h1-only        # HackerOne reports only
node scripts/setup-data.mjs --dataset-only   # Writeup links, tool index and excerpts
```

You can also start setup with `bun scripts/setup-data.mjs`. Keep `node` on your PATH for the rebuild scripts.

### Search locally

```sh
node scripts/search-h1.mjs "invoice" --limit 10
node scripts/search-dataset.mjs links "access control"
node scripts/search-dataset.mjs tools "reporting"
node scripts/search-dataset.mjs text "remediation"
```

Generated files stay in `references/data/` and are excluded from Git. Counts vary as sources change. Check the original publication before citing an excerpt; the scraped text can be incomplete or unrelated to its label.

[Data quality and file descriptions](references/data/README.md) · [Manual rebuild](scripts/rebuild/README.md)

## Benchmark

| Without skill | With skill | Change |
|---:|---:|---:|
| 58.39% · 327/560 | **66.61% · 373/560** | **+8.21 percentage points** |

Two local models answered the same **140 fictional questions** twice with the answer positions reversed. The assisted condition included the skill’s inspector and optional text advisor. The paired 95% interval for the overall change was **+4.11 to +12.50 points**.

| Task | Without skill | With skill |
|---|---:|---:|
| Duplicate references | 53.75% | **71.25%** |
| Fix comparisons | 50.00% | **67.50%** |
| Citation matching | 53.75% | **66.25%** |
| Review chronology | 51.25% | **62.50%** |
| CVSS calculation | 53.75% | **56.25%** |
| Claim support | **71.25%** | 70.00% |
| Report wording | **75.00%** | 72.50% |

**Five of seven areas improved.** Qwen rose from 64.64% to 83.21%. SmolLM2 chose A on all 280 assisted trials, scoring 50.00% versus 52.14% unaided. The study measured model choices, not the calculator’s standalone accuracy or the quality of a complete written report.

[Full results](benchmark/ab/RESULTS.md) · [Method and limitations](benchmark/ab/README.md) · [Download all 1,120 decisions](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest/download/with-without.csv)

Recompute the comparison from the source checkout without downloading models:

```sh
node benchmark/compare.mjs
```

### Amazon Ergo through Kiro CLI

The same 140 questions, key and scoring, run with Amazon Ergo instead of the local models. Ergo already scored 100% in six areas without the skill, so the benchmark cannot show a larger gain for it.

| Task | Without skill | With skill |
|---|---:|---:|
| Overall (280 choices) | 98.57% | **100.00%** |
| CVSS calculation | 90.00% | **100.00%** |
| Other six areas | 100.00% | 100.00% |

The overall change is +1.43 points, with a 95% interval of 0.00 to 3.21. This does not meet the pre-run rule, which requires a positive lower bound and improvement in every area. Effort level could not be set for Ergo, so the model default ran. [Details and reproduction](benchmark/ab/ergo/README.md)

### Three-way benchmark: model, skill, skill + tools

The [extended benchmark](benchmark/tools/README.md) pairs each of the 140 original questions with a separately scored offline tool question. It compares **unaided**, **SKILL.md only**, and **SKILL.md plus tool results** for Qwen, SmolLM2 and Amazon Ergo. It reports the original review score, tool questions, the 40-question vector subset and the combined score separately. The historical results above predate this comparison. [Local and Ergo results](benchmark/tools/RESULTS.md) are available.

Run the tool checks directly without a model:

```sh
node benchmark/tools/score.mjs --check
```

The `skill` condition in both benchmarks above uses a frozen copy of the v3.4.0 entry file ([snapshots](benchmark/snapshots/README.md)), so the published scores stay reproducible while `SKILL.md` improves.

### Agent benchmark: a real agent, not a pre-selected tool

The [agent benchmark](benchmark/agent/README.md) runs Amazon Ergo as an agent on 65 fictional evidence folders (19 held out) and scores what it did and wrote: verdict, classification, citations, unsupported claims, abstention, tool selection (audited from the tools, not from the answer), safety and cost. Three conditions separate the skill from the answer format.

| Ergo, 65 cases | Unaided | Format only | Skill |
|---|---:|---:|---:|
| Composite | 32.1% | 90.8% | **92.9%** |
| Attack-vector discovery | 33.3% | 46.7% | **78.2%** |
| Verdict accuracy | 0.0% | **84.7%** | 81.4% |

Most of the gap over an unaided agent is the answer format. The skill's extra gain over format-only is **+2.1 points (95% interval −1.4 to +6.2), not statistically clear**. The clearest gain is discovery. Verdict accuracy did not improve in that run. The cause was a missing rule for fix comparisons, which is now fixed.

Five models were then run on the updated skill and 69 cases ([all numbers](benchmark/agent/MODELS.md)). **The effect depends on the model.** Skill minus format-only on the composite: Ergo +5.1, Sonnet +1.5, MiniMax +0.3, Opus −0.7, Haiku −5.1 (−10.2 outside discovery, a clear drop: its answers more often broke the required layout). Only Ergo's held-out gain and Sonnet's no-discovery gain have intervals above zero. Sonnet and Opus refused most attack-vector discovery requests even with an in-scope scope file. Read the [first run's results](benchmark/agent/RESULTS.md), including what is still wrong.

```sh
node benchmark/agent/score.mjs --check
node benchmark/agent/score.mjs benchmark/agent/results/ergo-run2.jsonl
```

## Standard answer format

`SKILL.md` routes a request to the right check and asks for one fixed layout: Verdict, an Evidence table (claim, one-word classification, `path:line`), Limitations and Checks. See the [response format](references/response-format.md), and check a draft with `node scripts/check-response.mjs <file.md>`.

## Work with your own records

| Task | Guide |
|---|---|
| Check a quotation, score, duplicate, fix or timeline | [Inspect a record](references/inspection.md) |
| Compare report wording and flag uncertain claims | [Optional text advisor](references/inspection.md#optional-text-advice) |
| Register evidence and keep exact line citations | [Finding layout](references/finding-layout.md) |
| Review a disputed claim or incomplete fix | [Decision examples](references/review-decisions.md) |
| Freeze files and verify a signed decision | [Package and review](references/submission.md) |

### Prepare a report

```sh
node scripts/finding.mjs init ../BB-0001
# Fill in finding.yaml and REPORT.md, then register your redacted exhibits.
node scripts/finding.mjs sync ../BB-0001
node scripts/finding.mjs status ../BB-0001 --json
```

The checker compares citations, file hashes, environment labels, report sections and CVSS scores. It flags possible sensitive material and records progress for the next session.

### Compare text locally

The optional English text advisor uses [Astral `uv`](https://docs.astral.sh/uv/getting-started/installation/). If needed, install it once for your platform:

```sh
# macOS / Linux
curl -LsSf https://astral.sh/uv/install.sh | sh

# Windows PowerShell
winget install --id astral-sh.uv -e
```

From the skill folder, verify `uv` and run setup. The setup script uses `uv` to create a dedicated Python 3.12 environment and install dependencies, then downloads about 253 MB of model files. Review runs locally.

```sh
uv --version
node scripts/setup-semantic.mjs
node scripts/finding.mjs advise ../bb-example
```

The advisor can flag contradictions or decline to recommend a sentence. It cannot verify a claim or sign a report.

### Independent review

Open `review-desk/index.html` locally to manage a workspace. The reviewer opens `review-desk/reviewer.html` on their own device. Only `submission/content/` is intended for an approved handoff. Keep private keys and working notes out of the package. Nothing in this workflow sends a report.

## Build and verify

```sh
node tests/regressions.mjs
node --test tests/*.test.mjs review-desk/tests/review.test.cjs
node benchmark/workflow.mjs
node benchmark/compare.mjs --check
node benchmark/tools/score.mjs --check
node benchmark/agent/score.mjs --check
node scripts/build-vector-catalog.mjs --check
```

Build the standalone ZIP with `./scripts/build-skill.ps1` in PowerShell. [Release notes and checksums](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest) are published with the download.

[MIT license](LICENSE) · [FIRST calculator license](scripts/lib/first/LICENSE) · [Third-party notices](NOTICE.md)
