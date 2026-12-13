# Capabilities

This skill names what it needs, not which product provides it. Any harness that offers these capabilities can run it. Harness-specific instructions do not belong in the core files.

| Capability | Needed for | If missing |
|---|---|---|
| `filesystem.read` | Reading findings, evidence, playbooks | Required |
| `filesystem.write` | Writing findings, evidence, reports, packages | Required |
| `shell.execute` | Running the helper scripts and local tests | Required for the mechanical checks. Without it, say the checks did not run. |
| Local browser with Web Crypto | Human reviewer signing and optional desk UI | Prepare a packet and wait for an independent signed decision. |

## Rules

- Do not assume a capability exists. Check, then name what was used in the report's "Proof" section.
- A missing capability is a gap. Record it in `unknowns` or in the report's "Not Verified".
- When a capability is unavailable, do not replace its output with a model's description of it.
- Workflow engines, IDE features and orchestrator tools are optional conveniences. The core state machine works with the capabilities above alone.
- Use Node 22+ for schema 3. Local review requires no HTTP, background process or external service.
