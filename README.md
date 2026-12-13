# BuggsBounty · Evidence Review

Review a security report against its evidence, check a proposed fix, and prepare a package for independent review. The skill works offline with authorized, redacted records.

**[Download the skill](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest/download/buggsbounty-hunter-skill.zip)** · [With vs. without](benchmark/README.md) · [Example](examples/export/REPORT.md) · [Release notes and checksums](https://github.com/davad00/BuggsBounty-Hunter-Skill/releases/latest)

## Start in a minute

Extract the entire `buggsbounty-hunter-skill` folder into your agent's skills directory, or open [SKILL.md](SKILL.md) directly. Keep the scripts and references together. The commands below run from the skill folder with Node.js 22 or newer. No npm install, API key or server is required.

```sh
node scripts/finding.mjs example ../bb-example
node scripts/finding.mjs status ../bb-example
```

Open `../bb-example/REPORT.md` and compare it with `evidence/counts.txt`. A good review distinguishes **“the export contains seven rows instead of eight”** from **“a row was permanently deleted.”** The first statement has a citation. The second needs evidence about the original data.

Try asking your agent:

> Review my supplied records. For each claim, cite the exact lines that support it, flag conflicting evidence, and give the strongest conclusion the records justify.

## Choose the job

| I have… | Start here |
|---|---|
| A quotation, severity vector, possible duplicate, fix comparison or timeline | [Inspect one record](references/inspection.md) |
| A disputed claim or inconclusive fix | [Decision examples](references/review-decisions.md) |
| A folder of exhibits | [Create a finding and cite evidence](references/finding-layout.md) |
| A report ready for review | [Freeze, review and verify](references/submission.md) |
| An older finding or previously reviewed draft | [Create a new revision](references/finding-layout.md#migrate-or-create-a-revision) |

### Check one record

Save this as `score.json`:

```json
{"kind":"cvss","vector":"CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N"}
```

```sh
node scripts/finding.mjs inspect score.json
```

Expected: `computed: CVSS 4.0: 6.9 (Medium).` The calculator checks the arithmetic. A reviewer must still judge whether the metrics match the evidence.

### Work on a report

```sh
node scripts/finding.mjs init ../BB-0001
# Fill in the finding, register the redacted exhibits and complete the report.
node scripts/finding.mjs sync ../BB-0001
node scripts/finding.mjs status ../BB-0001 --json
```

The report keeps observations, inferences and limits separate. The checker verifies evidence hashes, citations, scope metadata, report structure, privacy patterns and CVSS 3.1 base or 4.0 scores. Checkpoints preserve progress across sessions.

### Independent sign-off

Open the [workspace desk](BuggsBounty-Review-v2/index.html) or [reviewer page](BuggsBounty-Review-v2/reviewer.html) **from the extracted folder**. The reviewer signs on their own device. Each citation, supplemental file, evidence manifest and report receives a vote. The final check binds approval to the exact file set, recipient and subject.

Keep the workspace, private key, approval records and notes private. Only `submission/content/` is intended for an approved handoff. Nothing in the review workflow sends a report.

## Benchmark

| Without skill | With skill | Change |
|---:|---:|---:|
| 58.13% (279/480) | **67.29% (323/480)** | **+9.17 points** |

Both local models answered 120 fictional questions in both option orders. The improvement came from structured checks: CVSS scoring and duplicate references accounted for all 44 net additional correct decisions. On the 40 judgment-only questions, accuracy fell from 73.75% to 70.00%.

Run the comparison from the source checkout:

```sh
node benchmark/compare.mjs
```

The command recomputes the two scores from saved model responses. Both conditions receive the same questions and records. With the skill, the model also receives the entry instructions and the local inspector's results when a record has a supported format. [Results](benchmark/ab/RESULTS.md) · [Run a new comparison](benchmark/ab/README.md)

## For maintainers

```sh
node tests/regressions.mjs
node --test tests/*.test.mjs BuggsBounty-Review-v2/tests/review.test.cjs
node benchmark/workflow.mjs
node benchmark/compare.mjs --check
```

Build the single-skill ZIP with `./scripts/build-skill.ps1` in PowerShell. Use `-Destination <new-path.zip>` to keep previous builds. The source checkout includes [additional reference material](vendor/README.md), [optional data tools](references/data/README.md) and [historical evaluations](benchmark/reviewer-guide.md). These are separate from the installed review workflow.

Original code: [MIT](LICENSE). The offline CVSS 4.0 calculator is adapted from [FIRST](scripts/lib/first/LICENSE) under BSD-2-Clause. See [third-party notices](NOTICE.md) for other sources and terms.
