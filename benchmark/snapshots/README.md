# Frozen benchmark inputs

Published benchmark logs depend on the exact prompt text that produced them. The live `SKILL.md` is free to change; the files here are not.

| Snapshot | Used by | Notes |
|---|---|---|
| [`v3.4.0/SKILL.md`](v3.4.0/SKILL.md) | `benchmark/ab` and `benchmark/tools` | Byte-identical to `SKILL.md` at v3.3.0 and v3.4.0. Its SHA-256 is part of the protocol hash. |

Rules:

1. Never edit a snapshot. A change invalidates `node benchmark/compare.mjs --check` and `node benchmark/tools/score.mjs` for the logs that depend on it.
2. To benchmark a new entry file, add `snapshots/<version>/SKILL.md`, point a new protocol at it and record new logs. Keep the old snapshot and logs.
3. `tests/skill-contract.test.mjs` checks that the snapshot still matches its recorded digest.

The `skill` condition in the published results therefore measures the v3.4.0 entry file, not the current one. The [agent benchmark](../agent/README.md) measures the live skill.
