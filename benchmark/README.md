# Without skill vs. with skill

| Without skill | With skill | Difference |
|---:|---:|---:|
| 58.13% | **67.29%** | **+9.17 percentage points** |

The paired 95% interval was +5.21 to +13.33 points. The gain was concentrated in scoring and duplicate references. The model-only judgment tasks declined by 3.75 points.

```sh
node benchmark/compare.mjs
```

One command, two scores. It recomputes the comparison from the saved responses without downloading a model.

Both conditions use the same 120 questions, evidence, answer options, models and decoding settings. Each question is repeated with the answers swapped. **With skill** includes the actual instructions and local checks for structured records. **Without skill** uses the model alone.

[See the results](ab/RESULTS.md) · [Inspect the method or run it again](ab/README.md)
