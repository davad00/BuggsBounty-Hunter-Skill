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
```

Build the standalone ZIP with `./scripts/build-skill.ps1` in PowerShell. [Release notes and checksums](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest) are published with the download.

[MIT license](LICENSE) · [FIRST calculator license](scripts/lib/first/LICENSE) · [Third-party notices](NOTICE.md)
