# BuggsBounty Evidence Review

Extract the whole `buggsbounty-hunter-skill` directory together. Put it in your agent's skills folder, or point your agent to [SKILL.md](SKILL.md). The skill needs Node 22+ for local commands. No dependencies, accounts or data downloads are required.

Try this from the extracted directory, using a new destination:

```text
node scripts/finding.mjs example ../bb-example
node scripts/finding.mjs status ../bb-example
```

Read the generated `REPORT.md` beside its source exhibit. The example is a fictional local record with two claims and no approvals. For a real case, work outside the installed directory. Create a new draft with `node scripts/finding.mjs init ../BB-0001`, then follow [finding layout](references/finding-layout.md).

For one structured record, run `node scripts/finding.mjs inspect record.json`. See [inspection examples](references/inspection.md) for the five supported formats. CVSS 3.1 base and 4.0 scores are computed locally. The bundled FIRST calculator's [BSD license](scripts/lib/first/LICENSE) is included.

Run `node benchmark/workflow.mjs` to test the installed tools using temporary fictional records. See [without skill vs. with skill](https://github.com/davad00/BuggsBounty-Hunter-Skill/tree/v3.2.0/benchmark/ab) for the model comparison.

Example prompt:

> Review my supplied records. For each conclusion, identify the exact lines that support it and any conflicting evidence. Tell me what remains unknown. Keep incomplete work in draft.

- [Review decisions and fix comparisons](references/review-decisions.md)
- [Package and signed review instructions](references/submission.md)
- [Local workspace desk](BuggsBounty-Review-v2/index.html)
- [Independent reviewer](BuggsBounty-Review-v2/reviewer.html)

Open the HTML files locally in a modern browser. Only the independent reviewer handles their private key and passphrase. The tools do not send reports.
