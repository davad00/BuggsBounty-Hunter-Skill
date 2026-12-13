# Without skill vs. with skill

| Without skill | With skill | Difference |
|---:|---:|---:|
| 58.39% | **66.61%** | **+8.21 percentage points** |

The paired 95% interval was +4.11 to +12.50 points. Five of seven areas improved. Claim support and report wording declined. SmolLM2 selected A on every assisted trial, scoring 50% because the two passes reversed all choices.

```sh
node benchmark/compare.mjs
```

One command, two scores. It recomputes the comparison from the saved responses without downloading a model.

Both conditions use the same 140 questions, evidence, answer options, models and decoding settings. Each question is repeated with the answers swapped. **With skill** includes the actual instructions and local checks, including the optional text advisor. **Without skill** uses the model alone.

[See the results](ab/RESULTS.md) · [Inspect the method or run it again](ab/README.md)
