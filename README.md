# BuggsBounty-Hunter-Skill

An agent skill for authorized bug bounty and web, API and mobile security testing. It gives your AI coding agent a hunting workflow, per-vulnerability playbooks, a proof gate that rejects unverified findings, and a searchable library of disclosed reports.

It works with any agent that supports the `SKILL.md` format: Kiro, Claude Code, Codex and similar.

> **Authorized testing only.** Use this on programs and assets you are permitted to test, and follow each program's scope, rate limits and safe-harbor rules. The skill is built to stop unverified or inflated reports, not to automate attacks.

## What you get

- **A hunting workflow**: scope, threat model, recon, hypothesis, brocard triage, prior art, manual test, proof gate, false-positive gates, variant hunt, report, fix retest.
- **13 core playbooks plus 3 more**: XSS, IDOR, SSRF, SQL/NoSQL injection, RCE, OAuth/JWT/SAML, CSRF/CORS, smuggling and cache, race conditions, API/GraphQL, cloud and secrets, mobile, XXE/traversal/prototype pollution, plus Firebase/BaaS, insecure defaults, and CI/GitHub Actions with AI agents.
- **Proof gate**: reproduce by hand with a control, explain the mechanism, claim only demonstrated impact. `scripts/proof-gate.mjs` lints a report for missing sections, slop wording and unfilled placeholders.
- **State machine, not a checklist**: research, evidence, report, submission and impact are separate fields. "Reproduced locally" and "live in production" never blur together. Lead order drops dead routes early, before expensive local proof.
- **Explanation gate**: the agent answers the explanation questions with evidence. A human or independent reviewer verifies them. The gate blocks submission, not research.
- **Mechanical checks**: CVSS v3.1 recomputed from the vector, secret and PII scanning, evidence hashing with command and environment records, package freezing, stale-status detection, and a send gate that never sends. Tests cover each failure mode: `bun tests/regressions.mjs`.
- **Harness-neutral**: the core needs only filesystem, shell and HTTP capabilities (`references/capabilities.md`). Session preferences live in one plain YAML profile (`references/session-profile.yaml`).
- **Trail of Bits practices**: threat model first, vulnerability triage brocards, false-positive gates, variant analysis, three-arm fix verification, differential review, MCP and agent attack surface, CVSS v4.0.
- **Prior-art search** (built locally, see below): about 15,000 disclosed HackerOne reports, 4,000+ writeup links and 460+ tools.
- **Vendored companion skills**: 19 Trail of Bits plugins and OpenAI's `security-threat-model`, unmodified, with licenses.

## Install

### Quick install (recommended): `skills` CLI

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

The skill's name inside the CLI is `buggsbounty-hunter-skill`. Run `npx skills list` to see its install folder, then use that folder for the data setup step below.

### Manual install with git

You need `git` and Node 18+ (or Bun) for the helper scripts and data setup.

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

> Use the bug bounty skill. I am testing `app.example.com` under the Example program (scope: ... ). Help me threat-model it and test the invoice API for access control bugs.

### Update

With the `skills` CLI: `npx skills update`. With git:

```bash
git -C ~/.kiro/skills/BuggsBounty-Hunter-Skill pull
```

## Step 2 (recommended): download the prior-art data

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

## How it works

```
Scope -> Threat model -> Recon -> Hypothesis -> Brocard triage -> Prior art
      -> Manual test with control (evidence recorded) -> Proof and false-positive gates
      -> Variant hunt -> Score -> Explanation self-check -> Report and package
      -> Lint and freeze -> Human approval -> Send (outside the skill) -> Record send
```

Each finding lives in one directory with one source of truth (`templates/finding.yaml`). Check it:

```bash
node scripts/lint-finding.mjs BB-0001          # flags and problems, separately
node scripts/evidence.mjs verify BB-0001       # evidence hashes
node scripts/check-submission.mjs BB-0001 --freeze
node scripts/check-submission.mjs BB-0001      # package check
node tests/regressions.mjs                     # the check suite itself (Bun or Node)
```

Structure, CVSS, redaction and evidence flags do not show that a bug is real. The lint says so in its output. Only evidence and a human verification do. The older report checker still works:

```bash
node scripts/proof-gate.mjs my-report.md
```

Nothing in the scripts sends mail or contacts a vendor. Sending is a separate step that needs approval (`references/submission.md`).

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
  capabilities.md             harness-neutral capability names and fallbacks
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
  lint-finding.mjs            flags, state rules, evidence, CVSS, redaction, stale status
  evidence.mjs                record and verify evidence hashes
  scan-secrets.mjs            secrets, session material, emails
  check-submission.mjs        freeze, package check, send gate, one-send lock (never sends)
  check-roots.mjs             one root cause in several findings
  lib/                        yaml-lite (no dependencies), cvss, shared enums
  proof-gate.mjs, searches, setup-data, sync-companions, rebuild/
tests/regressions.mjs         regression suite for the checks
templates/                    finding.yaml, REPORT.md
vendor/README.md              companion skills index
vendor/                       unmodified third-party skills with licenses
```

## Troubleshooting

- **Skill not found**: check the folder is directly under your agent's `skills/` directory and contains `SKILL.md`. Reload the agent.
- **`npx skills` fails on an old Node**: the CLI needs Node.js 22.20+. Use `bunx skills add ...`, upgrade Node, or use the manual git install.
- **`Data not found`**: run `node scripts/setup-data.mjs`.
- **Lint says "report is not supported"**: the report state is higher than the checks allow. Lower `status.report` or fix the failing check. The lint never raises a state for you.
- **Lint says "stale"**: `REPORT.md` status snapshot differs from `finding.yaml`. Update the snapshot line, then re-freeze.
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
