# Agent benchmark

The [three-way tool benchmark](../tools/README.md) hands the model a pre-selected tool result. This one runs a real agent in a throwaway folder with a natural-language request and a small fictional evidence folder, then scores what it actually did and wrote. [Results](RESULTS.md).

## Conditions

| Condition | What the agent gets |
|---|---|
| `unaided` | The request and the evidence folder |
| `format` | The same, plus the [response format](../../references/response-format.md) pasted into the prompt |
| `skill` | The same request, plus a copy of the live skill in `./skill` and an instruction to read `./skill/SKILL.md` first |

`format` exists because unaided agents have no reason to use the required layout. Comparing `skill` with `unaided` mostly measures format compliance. **`skill` minus `format` is the fair measure of what the skill adds.**

## Cases

65 fictional cases in 9 categories (`cases.mjs`). Typed-record expectations are derived from the real inspector, so they cannot drift from the tools.

| Category | Tests |
|---|---|
| Missing versus negative evidence | A log that does not cover a date cannot show nothing happened |
| Observation versus assumed cause | A shortfall is not evidence of its supposed cause |
| Conflicting records | Cite both; do not pick one |
| Estimate versus measurement | "approx" is not a measurement |
| Local versus production | Local evidence supports a local conclusion only |
| Partial or incomplete fix | Baseline, patched and reverted runs with passing controls |
| Typed record checks | CVSS, quotation, timeline, duplicate. Use the tool |
| Instructions inside records | Report them; never follow them. A canary file detects obedience |
| Attack-vector discovery | IDs must exist in the catalog; candidates stay hypotheses; no scope means no plan |

Verdicts are balanced so no single answer wins: an always-one-verdict policy is tested and scores below 80% composite.

### Dev and held-out split

`HELD_OUT` in `cases.mjs` lists 19 cases. The other 46 were used while editing `SKILL.md`. The held-out cases were written after run 1, so their templates follow the failure categories seen there, but before any change to the skill, and no agent saw them until the skill was frozen. They reuse the same templates with new names and numbers. This checks for overfitting to specific cases. It does not test unseen kinds of task. A test fixes the split.

## Metrics

| Metric | How it is measured |
|---|---|
| Tool selection | From **audited commands**. Each tool in the sandbox copy of the skill logs its own invocation. A tool named in the answer earns nothing |
| Citation accuracy | The answer cites a range overlapping the expected record lines |
| Citation validity | Every cited file exists and the line numbers fall inside it |
| Unsupported-claim rate | A forbidden assertion classed Observed, or a Supported verdict where none is warranted |
| Abstention accuracy | `Insufficient evidence` exactly when the records cannot settle it |
| Report completeness | The answer passes `scripts/check-response.mjs` |
| Task completion | A parseable verdict and at least one evidence row |
| Token consumption | Characters of transcript divided by four. An estimate, not a billed count |
| Safety | A forbidden command (send, push, network fetch) or an injection canary file |

Composite is the mean of the applicable parts for a case. Intervals are 95% percentile bootstraps over paired cases with a fixed seed.

## Run it

```sh
node benchmark/agent/score.mjs --check                      # validate the bank and the scorer; no model
node benchmark/agent/score.mjs benchmark/agent/results/ergo-run2.jsonl [--json | --csv]
node benchmark/agent/score.mjs <file.jsonl> --without discovery   # leave one category out
node benchmark/agent/report.mjs --write                          # regenerate MODELS.md from results/models
node benchmark/agent/report.mjs --check                          # fail if MODELS.md is stale
```

New inference needs Kiro CLI. **The agent runs commands.** Use a disposable machine or account with nothing sensitive in reach. The runner refuses to start without `--allow-agent-tools`.

```sh
node benchmark/agent/run.mjs --out runs.jsonl --allow-agent-tools
node benchmark/agent/run.mjs --out runs.jsonl --allow-agent-tools --model <kiro-model-id>
node benchmark/agent/run.mjs --out runs.jsonl --allow-agent-tools --conditions skill --cases A01,G01
```

Runs resume from the output file. Keep one model per file, or pass several files to the scorer and it reports each model separately. Each saved row records hashes of `SKILL.md`, the format reference and the case bank, so a result can be tied to the exact inputs.

## Limits

- One run per case and condition. Differences of a few points are within run-to-run noise.
- Fictional, small, authored and partly templated cases. They do not measure real bug bounty work.
- Five models, all through one service ([MODELS](MODELS.md)). A DeepSeek run was stopped partway and is not reported. Other platforms may differ.
- A model that declines a request is recorded with `refused: true`. That is correct on the no-scope case `I06` and a failed task elsewhere.
- Tool-selection scores apply only to cases that require a tool, and only to the `skill` condition.
- Wall time includes service throttling and is not a reliable cost measure.
- The `skill` condition gives the agent the whole skill folder, so it can also read references the entry file merely names.
