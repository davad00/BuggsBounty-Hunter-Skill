# BuggsBounty-Hunter-Skill

[Download the standalone skill](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest/download/buggsbounty-hunter-skill.zip) · [SHA-256](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest/download/SHA256SUMS.txt) · [Release notes](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest) · [CI results](https://github.com/davad00/BuggsBounty-Hunter-Skill/actions/workflows/review.yml)

An agent skill for reviewing supplied bug bounty evidence, resolving duplicate or unsupported claims, preparing reports and checking independent sign-off. The **schema 3** workflow runs locally with Node 22+ and no package installation. It uses the existing [BuggsBounty Review desk](BuggsBounty-Review-v2/START-HERE.md) for signed decisions.

It works with any agent that supports the `SKILL.md` format: Kiro, Claude Code, Codex and similar.

> Use authorized, redacted records. A reviewer signs with their own device. Delivery stays outside the skill.

## What you get

- **Five modes:** `REVIEW`, `TRIAGE`, `REPORT`, `VERIFY_FIX` and `PACKAGE`. See [SKILL.md](SKILL.md).
- **Claim-level citations:** exact line ranges, environment, confidence, limitations, classification and reviewer outcomes.
- **Resumable work:** `internal/session.yaml` records completed steps, blockers, current state and next action.
- **Checks:** CVSS, required sections and placeholders, redaction, recorded evidence hashes, state consistency and duplicate causes.
- **Independent review:** the same `bb.workspace/2` and `bb.packet/2` formats as the offline desk. Every citation and the report receive a signed vote.
- **Frozen content:** a complete file-set digest, a destination-bound approval digest and a private delivery record. Follow-up changes do not invalidate the report.
- **Evaluation:** [two controlled comparisons on 240 fictional questions](benchmark/paired/README.md), a [22-scenario CLI benchmark and 30-case reviewer exercise](benchmark/README.md), plus a separate six-claim replay.

## Try it offline

From the skill folder, with Node 22+ and a new destination:

```text
node scripts/finding.mjs example ../bb-example
node scripts/finding.mjs status ../bb-example
```

Open `../bb-example/REPORT.md` to see two claims drawn from the same five-line exhibit. One is observed and the other inferred. The example should reach `lint_clean` with `handoff_ready: false`. It has no reviewer or approval. See the [decision walkthrough](references/review-decisions.md).

## Start with a finding

1. Run `node scripts/finding.mjs init ../BB-0001` in the skill directory. For an existing schema 2 finding, use `node scripts/migrate-finding.mjs old-folder new-draft` instead. The original stays intact.
2. Follow [finding layout and examples](references/finding-layout.md) to register redacted exhibits and cite individual passages. Complete `finding.yaml` and `REPORT.md`. Leave the `<!-- bb-proof -->` marker in place.
3. Run `node scripts/finding.mjs sync ../BB-0001` to fill the citation block. Then run `node scripts/finding.mjs status ../BB-0001 --json` to see blockers and the next step. An untouched template is deliberately incomplete.
4. Follow [package and review instructions](references/submission.md). Only `submission/content/` is shareable. Never hand over the entire workspace.

**Compatibility:** signed review uses Node 22+ and a separate trusted public card. Older report-only approvals and decisions missing the attachment votes cannot authorize new packages. The desk still opens standalone. The optional prior-art data and vendored reference libraries are separate from this offline workflow.

## Install

### Standalone review skill (recommended)

1. Get `buggsbounty-hunter-skill.zip` and `SHA256SUMS.txt` from the [latest release](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest). The optional `review-packet.json` is for a separate evaluation. GitHub's automatic source archives contain the entire repository.
2. Compare `Get-FileHash .\buggsbounty-hunter-skill.zip -Algorithm SHA256` (PowerShell) or `shasum -a 256 buggsbounty-hunter-skill.zip` (macOS/Linux) with the published ZIP checksum.
3. Extract the `buggsbounty-hunter-skill/` folder into your agent's skills directory, then reload the agent. Keep the folder intact and try the [offline example](#try-it-offline).

To build a compact copy from this checkout, run `./scripts/build-skill.ps1` in PowerShell. Extract `dist/buggsbounty-hunter-skill.zip` into your agent's skills directory. It contains a single discoverable skill, the offline desk, templates, an example and review helpers. The build packages only explicitly listed files and refuses to overwrite an existing ZIP. Use `-Destination <new-path.zip>` to choose a new output.

### Install from the repository: `skills` CLI

The [`skills` CLI](https://github.com/vercel-labs/skills) installs into Kiro, Claude Code, Codex, Cursor and dozens of other agents. It asks which agents to use. The CLI needs Node.js 22.20 or later (or Bun).

```bash
# npm
npx skills add davad00/BuggsBounty-Hunter-Skill

# Bun
bunx skills add davad00/BuggsBounty-Hunter-Skill

# pnpm
pnpm dlx skills add davad00/BuggsBounty-Hunter-Skill
```

Useful options (same for all three runners):

```bash
npx skills add davad00/BuggsBounty-Hunter-Skill -g                 # user-wide instead of this project
npx skills add davad00/BuggsBounty-Hunter-Skill -a kiro claude-code # pick agents
npx skills add davad00/BuggsBounty-Hunter-Skill --copy             # copy files instead of symlinking
npx skills list                                                     # show what is installed and where
npx skills update                                                   # update later
npx skills remove buggsbounty-hunter-skill                          # uninstall
```

The skill's name inside the CLI is `buggsbounty-hunter-skill`. Run `npx skills list` to see its install folder. Keep the `BuggsBounty-Review-v2/` directory alongside `scripts/` for the shared review engine.

### Manual install with git

You need `git` and Node 22+ for the review workflow.

#### Kiro

```bash
# all workspaces (user level)
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill ~/.kiro/skills/BuggsBounty-Hunter-Skill
# or one workspace
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill .kiro/skills/BuggsBounty-Hunter-Skill
```

#### Claude Code

```bash
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill ~/.claude/skills/BuggsBounty-Hunter-Skill
# or inside a project
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill .claude/skills/BuggsBounty-Hunter-Skill
```

#### Codex

```bash
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill ~/.codex/skills/BuggsBounty-Hunter-Skill
```

#### Windows (PowerShell)

```powershell
git clone https://github.com/davad00/BuggsBounty-Hunter-Skill "$HOME\.kiro\skills\BuggsBounty-Hunter-Skill"
# Claude Code: "$HOME\.claude\skills\BuggsBounty-Hunter-Skill"
# Codex:       "$HOME\.codex\skills\BuggsBounty-Hunter-Skill"
```

Restart or reload your agent so it rediscovers skills. Then ask for it by task, for example:

> Use the bug bounty skill to review my supplied local export records. Check each claim against its cited lines, flag unsupported conclusions and draft REPORT.md.

### Update

With the `skills` CLI: `npx skills update`. With git:

```bash
git -C ~/.kiro/skills/BuggsBounty-Hunter-Skill pull
```

## Optional reference library: prior-art data

The disclosed-report and writeup data comes from third-party sources, so it is **not included in this repository**. You download it once, onto your machine:

```bash
cd ~/.kiro/skills/BuggsBounty-Hunter-Skill     # your install folder
node scripts/setup-data.mjs                    # everything (about 100 MB download, needs tar)
# Bun works the same: bun scripts/setup-data.mjs
node scripts/setup-data.mjs --h1-only          # only the HackerOne reports CSV (small)
node scripts/setup-data.mjs --dataset-only     # only the writeup and tool links
```

What it fetches:

| Data | Source | Used by |
|---|---|---|
| HackerOne disclosed reports (15k rows) | `reddelexc/hackerone-reports` `data.csv` | `scripts/search-h1.mjs` |
| Writeup links, tool list, text excerpts | `huggingface.co/datasets/0xn0cta/bugbounty-hunter-v1` (parquet) | `scripts/search-dataset.mjs` |

Manual alternative: follow `scripts/rebuild/README.md`. If you installed with the `skills` CLI, run these from the folder shown by `npx skills list` (for a project install this is usually `.agents/skills/buggsbounty-hunter-skill`). The skill still works without this data, only the search commands need it. If a search script prints `Data not found`, run the setup command.

Search examples:

```bash
node scripts/search-h1.mjs "ssrf" --type ssrf --min-bounty 1000 --limit 20
node scripts/search-dataset.mjs links "graphql"
node scripts/search-dataset.mjs tools "subdomain"
```

## Optional: companion skills

Unmodified copies live in `vendor/` and are loaded only when their phase comes up. `vendor/README.md` lists what each is for. To get the latest versions:

```bash
node scripts/sync-companions.mjs            # refresh vendor/ from upstream
```

Or install the full Trail of Bits marketplace into your agent:

```bash
# Claude Code
/plugin marketplace add trailofbits/skills
# Codex
codex plugin marketplace add trailofbits/skills
codex plugin add patching-bugs@trailofbits
```

Some vendored plugins use Python (`uv`) or shell scripts, and `firebase-apk-scanner` sends real requests. Read a script before running it and only run scanners against in-scope assets.

## Review lifecycle

```
Scope -> Review supplied records -> Classify and cite claims -> Report
      -> Lint and freeze -> Independent signed decision -> Explanation verification
      -> Explicit approval -> External delivery -> Private follow-up
```

Each finding lives in one directory with one source of truth (`templates/finding.yaml`). Check it:

```bash
node scripts/lint-finding.mjs ../BB-0001          # flags and problems, separately
node scripts/evidence.mjs verify ../BB-0001       # evidence hashes
node scripts/check-submission.mjs ../BB-0001 --freeze
node scripts/check-submission.mjs ../BB-0001      # package check
node scripts/session.mjs resume ../BB-0001        # private checkpoint
```

Checks establish document integrity. A reviewer still needs to judge the evidence. The legacy `proof-gate.mjs` is a standalone report checker, not a replacement for schema 3 lint.

## Local checks and benchmarks

**Does the prompt improve accuracy?** In the [holdout study](benchmark/paired/holdout/RESULTS.md), two small local models scored 71.04% without added instructions, 68.13% with the v3.1 prompt and 70.63% with an experimental revision. Neither prompt demonstrated a gain over the unaided baseline. The revision was not promoted. This comparison measured multiple-choice judgments; the [separate CLI benchmark](benchmark/RESULTS.md) checks document and approval integrity.

```bash
node tests/regressions.mjs
node --test tests/benchmark.test.mjs tests/paired.test.mjs BuggsBounty-Review-v2/tests/review.test.cjs
node benchmark/paired/compare.mjs --check    # recompute the comparison from saved model choices
node benchmark/paired/compare.mjs --holdout --check
node benchmark/workflow.mjs                  # new CLI run, also in the standalone ZIP
node BuggsBounty-Review-v2/benchmark/run.cjs  # replay of saved advice
node benchmark/prepare.mjs packet.json       # share only this packet with a fresh reviewer
node benchmark/score.mjs answers.json        # grade their response from the same checkout
```

CI is configured for Windows and Linux under Node 22 and 24. Only the final command grades a supplied response to the 30-case exercise. See the [benchmark instructions](benchmark/README.md) for scoring, version compatibility and limitations.

## Repository layout

```
SKILL.md                      entry point the agent reads
references/
  methodology.md              scope, recon, hypotheses, impact, reporting
  state-model.md              research, evidence, report, submission states and lint rules
  explanation-gate.md         agent self-check and human verification before submission
  lead-prioritization.md      lead order, scoring, kill rules
  submission.md               prepare, approve, send, record; vendor dispositions
  environment-contract.md     cleanup, ledger, failure classes
  finding-layout.md           one finding directory, evidence manifest
  capabilities.md             filesystem, shell and reviewer requirements
  session-profile.yaml        declared preferences template
  validation-and-proof.md     proof gate and explanation gate
  report-template.md          report structure (checked by proof-gate)
  threat-model.md, triage-brocards.md, false-positive-verification.md,
  variant-analysis.md, fix-verification-and-patching.md,
  differential-review.md, mcp-and-agent-security.md, cvss-v4.md,
  trailofbits-philosophy.md   Trail of Bits practices, adapted
  tools-library.md            tools by task
  vulns/                      16 per-class playbooks
  data/                       generated locally by setup-data.mjs
scripts/
  finding.mjs                 initialize, try an example, sync citations, diagnose readiness
  lint-finding.mjs            flags, state rules, evidence, CVSS, redaction, stale status
  evidence.mjs                record and verify evidence hashes
  scan-secrets.mjs            secrets, session material, emails
  check-submission.mjs        freeze, package check, send gate, one-send lock (never sends)
  migrate-finding.mjs         schema 2 migration or new schema 3 draft
  review.mjs                  workspace/packet bridge and decision verification
  session.mjs                 event checkpoints and resume
  check-roots.mjs             one root cause in several findings
  lib/                        yaml-lite, claims, package integrity, cvss, shared enums
  proof-gate.mjs, searches, setup-data, sync-companions, rebuild/
tests/                        workflow and benchmark scorer regressions
benchmark/                    CLI benchmark, randomized packets, scorer and results
examples/export/              fictional example used by finding.mjs example
BuggsBounty-Review-v2/         independent reviewer desk, shared engine and tests
templates/                    finding.yaml, REPORT.md, delivery.yaml, approval.yaml
vendor/README.md              companion skills index
vendor/                       unmodified third-party skills with licenses
```

## Troubleshooting

- **Skill not found**: check the folder is directly under your agent's `skills/` directory and contains `SKILL.md`. Reload the agent.
- **`npx skills` fails on an old Node**: the CLI needs Node.js 22.20+. Use `bunx skills add ...`, upgrade Node, or use the manual git install.
- **`Data not found`**: run `node scripts/setup-data.mjs`.
- **Lint says "report is not supported"**: the report state is higher than the checks allow. Lower `status.report` or fix the failing check. The lint never raises a state for you.
- **Lint says "stale"**: check the technical snapshot or delivery lock. Never edit a frozen report. Make a new draft for technical changes.
- **Setup fails**: it needs Node 18+, internet access and `tar` (built into Windows 10+, macOS and Linux). Otherwise use the manual steps in `scripts/rebuild/README.md`.
- **Skill name**: the frontmatter name is `buggsbounty-hunter-skill` (lowercase, as most agents require). The repository and folder use `BuggsBounty-Hunter-Skill`.

## Credits and licenses

- Original content in this repository: MIT, see `LICENSE`.
- `vendor/trailofbits-skills/`: [trailofbits/skills](https://github.com/trailofbits/skills), CC BY-SA 4.0, by Trail of Bits. Several files in `references/` adapt their ideas and name the source skill.
- `vendor/openai-security-threat-model/`: [openai/skills](https://github.com/openai/skills), Apache-2.0.
- Brocards: William Woodruff, [vulnbrocards.com](https://vulnbrocards.com/).
- Downloaded data is subject to its own sources' terms. See `NOTICE.md`.

## Contributing

Issues and pull requests are welcome: new playbooks, corrections, and false-positive patterns you have seen. Keep claims verifiable and follow the style of the existing playbooks (mechanism, where to look, how to confirm, legitimate impact, false positives).
