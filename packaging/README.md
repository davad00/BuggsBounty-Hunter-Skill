# BuggsBounty Evidence Review

Extract the whole `buggsbounty-hunter-skill` directory together. Put it in your agent's skills folder, or point your agent to [SKILL.md](SKILL.md). The skill needs Node 22+ for local commands. No dependencies, accounts or data downloads are required.

Try this from the extracted directory, using a new destination:

```text
node scripts/finding.mjs example ../bb-example
node scripts/finding.mjs status ../bb-example
```

Read the generated `REPORT.md` beside its source exhibit. The example is a fictional local record with two claims and no approvals. For a real case, work outside the installed directory. Create a new draft with `node scripts/finding.mjs init ../BB-0001`, then follow [finding layout](references/finding-layout.md).

For a single record, run `node scripts/finding.mjs inspect record.json`. See the [inspection examples](references/inspection.md) for citation matching, CVSS, duplicate references, fix evidence and chronology. CVSS 3.1 base and 4.0 scores are computed locally. The bundled FIRST calculator's [BSD license](scripts/lib/first/LICENSE) is included.

### Standard answer format

Answer in the fixed layout in `references/response-format.md` and check a draft with `node scripts/check-response.mjs <file.md>`. The check covers structure only.

### Offline attack-vector discovery

Generate scoped, evidence-gated hypotheses from the 1,250-item catalog. The planner does not send network traffic.

```sh
node scripts/vectors.mjs search "tenant graphql"
node scripts/vectors.mjs plan --scope "local lab policy" --environment local --features object-ids,multi-tenant,graphql --limit 25
```

Read `references/attack-vector-discovery.md` for the discovery loop and `references/attack-vectors.md` for the full itemized list. Candidates require scope, reachability, a control and evidence before they become findings.

### Optional claim and wording advice

The core checks require only Node.js. For English text comparisons, use `node scripts/setup-semantic.mjs` once with `uv` and internet access to install a separate CPU model and its Python environment. Then run `node scripts/finding.mjs advise ../bb-example` to inspect the claims in the example. [Setup, inputs and limitations](references/inspection.md#optional-text-advice). The advisor does not update or sign a finding.

Run `node benchmark/workflow.mjs` to test the installed tools using temporary fictional records. See [without skill vs. with skill](https://github.com/davad00/BuggsBounty-Hunter-Skill/tree/v3.4.0/benchmark/ab) for the historical model comparison and [three-way tool benchmark](https://github.com/davad00/BuggsBounty-Hunter-Skill/blob/v3.4.0/benchmark/tools/RESULTS.md) for the skill/tool results.

Example prompt:

> Review my supplied records. For each conclusion, identify the exact lines that support it and any conflicting evidence. Tell me what remains unknown. Keep incomplete work in draft.

- [Review decisions and fix comparisons](references/review-decisions.md)
- [Package and signed review instructions](references/submission.md)
- [Local workspace desk](review-desk/index.html)
- [Independent reviewer](review-desk/reviewer.html)

Open the HTML files locally in a modern browser. Only the independent reviewer handles their private key and passphrase. The tools do not send reports.
