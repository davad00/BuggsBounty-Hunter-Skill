# Capabilities

This skill names what it needs, not which product provides it. Any harness that offers these capabilities can run it. Harness-specific instructions do not belong in the core files.

| Capability | Needed for | If missing |
|---|---|---|
| `filesystem.read` | Reading findings, evidence, playbooks | Required |
| `filesystem.write` | Writing findings, evidence, reports, packages | Required |
| `shell.execute` | Running the helper scripts and local tests | Required for the mechanical checks. Without it, say the checks did not run. |
| `http.request` | Sending requests to the authorized target, and reading responses | Required for proof. Without it, mark the test as not run. |
| `browser.automate` | Browser-only behavior: DOM XSS, client-side flows, screenshots | Mark browser verification **not run**. Do not substitute a model's guess of what the page did. |
| `agent.spawn` *(optional)* | Independent reviewers, parallel research | Run the same plan sequentially. Independence is lost; record that in `unknowns`. |
| `background_process` *(optional)* | Long-running labs and scanners | Run in the foreground with a timeout, or use a user-space process started and stopped by the test. |

## Rules

- Do not assume a capability exists. Check, then name what was used in the report's "Proof" section.
- A missing capability is a gap. Record it in `unknowns` or in the report's "Not Verified".
- When a capability is unavailable, do not replace its output with a model's description of it.
- Workflow engines, IDE features and orchestrator tools are optional conveniences. The core state machine works with the capabilities above alone.
- The helper scripts run under Node 18+ and under Bun. The session profile says which one to use.
