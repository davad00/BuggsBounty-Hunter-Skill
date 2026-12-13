# BuggsBounty Evidence Review

Extract the whole `buggsbounty-hunter-skill` directory together. Put it in your agent's skills folder, or point your agent to [SKILL.md](SKILL.md). The skill needs Node 22+ for local commands. No dependencies, accounts or data downloads are required.

Try this from the extracted directory, using a new destination:

```text
node scripts/finding.mjs example ../bb-example
node scripts/finding.mjs status ../bb-example
```

Read the generated `REPORT.md` beside its source exhibit. The example is a fictional local record with two claims and no approvals. For a real case, work outside the installed directory. Create a new draft with `node scripts/finding.mjs init ../BB-0001`, then follow [finding layout](references/finding-layout.md).

Run `node benchmark/workflow.mjs` to exercise 22 real CLI checks on temporary fictional records. This measures the installed tools, not a model. For the separate 30-case review exercise, see the [benchmark guide](https://github.com/davad00/BuggsBounty-Hunter-Skill/tree/v3.1.0/benchmark). The answer key is not part of this installation.

Example prompt:

> Review my supplied records. For each conclusion, identify the exact lines that support it and any conflicting evidence. Tell me what remains unknown. Keep incomplete work in draft.

- [Review decisions and fix comparisons](references/review-decisions.md)
- [Package and signed review instructions](references/submission.md)
- [Local workspace desk](BuggsBounty-Review-v2/index.html)
- [Independent reviewer](BuggsBounty-Review-v2/reviewer.html)

Open the HTML files locally in a modern browser. Only the independent reviewer handles their private key and passphrase. The tools do not send reports.
