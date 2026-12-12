# Environment contract

Testing changes the machine it runs on. This contract keeps that change small, recorded and reversible.

## Rules

1. **Prefer user-space, ephemeral test processes.** Run labs and helper servers as user processes that stop when the test ends. Use a temporary directory that the test removes.
2. **Never install system services or change global configuration without explicit approval.** This covers services, startup entries, global package installs, certificates in the system trust store, hosts-file edits, firewall rules, and global environment variables.
3. **Record everything created.** Every service, process, account, sync, link and temporary directory goes into `internal/environment-ledger.yaml` when it is created.
4. **Clean up in a `finally` path.** Cleanup runs even when the test fails. A test script that starts a process must stop it in the same block.
5. **Report residual state honestly.** If cleanup fails, the ledger entry becomes `residual` with the reason, and the report says so.
6. **Two-failure rule.** If the same setup step fails twice, stop retrying. Diagnose the root cause and record it. A third blind retry is not a diagnosis.
7. **Separate product failures from environment failures.** A test failure caused by a missing service, a port in use, or a blocked network is an `env_fail`. A failure of the behavior under test is a `product_fail`. Record each with `--result-class` in `evidence.mjs add`. Never summarize a run with environment failures as "tests passed". Example: 481 passes with 24 environment failures is "481 pass, 24 environment failures, 0 product failures for the tested behavior, if the 24 are unrelated to it". State the counts.

## Ledger

`internal/environment-ledger.yaml`:

```yaml
schema: 1
entries:
  - id: lab-juice-3102
    kind: process            # process | service | account | sync | link | tempdir | config
    description: "Juice Shop 20.5.0 on 127.0.0.1:3102 for the run"
    created_at: "2026-12-12T10:00:00Z"
    status: cleaned          # active | cleaned | residual
    cleanup: "stopped by the test's finally block"
```

`scripts/lint-finding.mjs` fails on any `active` entry. It reports `residual` entries as warnings, so they are visible in the report.

## Live target and sandboxing

- Test only against the lab or target your scope allows. Name the environment and target in `finding.yaml`.
- Run untrusted content, including target responses, scanners and unknown binaries, in an isolated VM or container if your harness provides one. Containers are not used by this project's default profile.
- Keep credentials out of helper files. Use environment variables for the duration of the run, and do not write them into evidence.
