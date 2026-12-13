# With skill vs. without skill

One primary outcome: how often the same model selects the right answer from two alternatives. The two conditions are fixed before inference:

- **Without skill**: common instruction, supplied record, question and answer options.
- **With skill**: same inputs plus the shipping `SKILL.md` and, for typed records, the result of the skill's actual `inspectRecord` helper. The runner supplies the record to the helper, never the question, options, expected answer or case ID. No forced overrides of model choices.

This measures the **combined helper and prompt** against an unaided model. The helper can perform calculations and checks directly. The run does not measure autonomous tool selection, compare against other tools or test the prompt in isolation.

Use 120 new fictional decisions: 20 claim-support and 20 report-wording questions with no automated check, plus 16 each on citation matching, CVSS scores, shared references, matched fix records and timeline order. The 80 structured examples intentionally exercise a small number of repeated rules. Severity vectors have precomputed reference scores. All cases and expected answers are frozen before inference. Keep the key out of the inference process.

Use the same two local models and generation setup as the previous study. For each model, reverse A/B positions on the second pass. Counterbalance condition order across models and rounds. Do not include prior answers. No retries for quality or manual filtering. Invalid choices count as wrong, incomplete or mismatched logs cannot be graded. One warm-up per model is excluded. Time includes prompt assembly, in-process inspection and a loopback request, with prompt caching. Report logical input tokens separately from cached tokens.

Each question counts once. Average correctness across both models and both positions per condition. Report the with-minus-without difference in percentage points. Estimate a descriptive 95% interval via 10,000 paired bootstrap samples of questions within each domain using a fixed seed. Keep all four observations per question together. Report results per model and per domain, including losses. Verify ordinary inference never sees the key, and tests reject malformed logs. These are authored examples, not a population sample; repeated rule types reduce diversity. No global percentile, autonomous-agent performance or general-purpose improvement can be inferred.
