# Holdout study · protocol 2

The [first study](../RESULTS.md) did not establish a benefit from v3.1. Its short candidate was exploratory. This second study tests a new potential entry file, **including** its metadata, boundaries and on-demand workflow link. Both the revision and cases are locked before holdout inference. If it fails, do not silently substitute the first candidate or retune on these results.

Use the [original design](../PLAN.md) with these changes:

- Primary contrast: **revised entry minus no skill** on 120 new fictional questions. The unchanged v3.1 entry is a comparator. The new items use the same topic counts and answer format as before, new situations and a different permutation seed. No item is repeated across studies. Neither model receives labels, explanations, previous answers or tools.
- Use both models in both answer orders, one greedy choice per prompt. Keep the same error handling, equally weighted paired differences and 10,000 topic-stratified bootstrap samples. Report all 1,440 choices separately from the first study.
- To promote the revision, require the lower bound of its primary 95% interval to exceed zero, better accuracy than no skill on **both** models, and no increase in false claim acceptance or unsafe handoffs in aggregate versus no skill. Additionally require better aggregate accuracy and no increase in those two error counts versus v3.1. All other comparisons are descriptive.
- The task author has seen the first study. This is a fresh set of cases for the models, not an independently authored or representative real-world test. Evaluate selection of the better answer only. No inference about open-ended report quality or use of working files follows.
