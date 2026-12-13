# Across-the-board check, frozen before inference

One comparison: **without skill vs. with skill**. Use both local models (Qwen2.5 1.5B and SmolLM2 1.7B), the same questions, same raw data and two reversed option positions per case. Model choice is final in both conditions. No overrides, feedback, rerolls or discarding failures.

The earlier v3.2 cases were development material. Use 140 new fictional tasks, 20 in each of the seven existing categories, ten correct answers in each original position per category. The answer key is separately committed before inference. The inference runner never imports it.

- Without skill: the common task instruction and data only.
- With skill: the shipping entry prompt and actual inspection output. For 100 structured records, use the offline checks. For 40 prose cases, enable the optional pinned DeBERTa text advisor. For claim review it sees the passage and statement. For report wording it reads the two proposed drafts as sentences, sorted alphabetically independent of letter order. No case ID, answer key, question or option letters are passed to the advisor. It can abstain. Cache its scores once and account for this batch separately. This is a combined tools-plus-instructions comparison against a model without these tools.

Require higher observed accuracy in **every category** and on both models overall, plus a positive lower bound of the overall 95% paired bootstrap interval, before describing the benchmark as an across-the-board improvement. Also publish every category by model, regressions, inference cost and simultaneous intervals for the seven category contrasts. Never equate seven positive estimates with proof of a positive population effect in every category.

One case is one unit. Average the four paired correctness differences per question. Resample whole questions within each topic with replacement, 10,000 draws, retaining both models and both orders. Use 95% percentile bounds overall and Bonferroni-adjusted bounds per category (two tails, seven contrasts). Report including all questions. No ranking against other products, general-purpose reasoning, tool discovery, long-document performance or autonomous operation is measured.
