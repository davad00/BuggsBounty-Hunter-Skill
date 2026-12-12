# Threat model first

Adapted from OpenAI's `security-threat-model` skill (vendored in `vendor/openai-security-threat-model/`), the Trail of Bits patching playbook, and the Trail of Bits threat-model guide. Do this once per target, early, and update it when you learn something new. Keep it short.

## Why

The threat model tells you which findings are in play and which are noise. It also gives you the sentence a triager needs: "an attacker with X can do Y to Z".

## Inputs

- Program policy: in-scope assets, out-of-scope classes, severity rules, test accounts, safe harbor.
- What the product is: who uses it, what data it holds, which roles exist, multi-tenancy.
- For source-available targets: repo root, entry points, supported deployments.
- What you already observed (recon notes). Anchor claims to evidence. Do not invent components.

## Workflow

1. **Scope the system.** List components, data stores, third-party integrations, and how the system runs (web app, API, mobile app, library, worker). Separate runtime behavior from CI, build tooling, tests and examples. Mark out-of-scope parts explicitly.
2. **Boundaries and entry points.** List each trust boundary as an edge between two components with protocol, authentication, validation and rate limit. List entry points: endpoints, upload surfaces, parsers, webhooks, job triggers, admin tools, deep links, error and logging sinks.
3. **Assets.** Credentials and tokens, PII, money or credits, tenant isolation, integrity-critical state, build artifacts, audit logs.
4. **Attacker capabilities and non-capabilities.** Anonymous, any registered user, user of another tenant, role X, network position, local app on the device. State what the attacker cannot do, so impact is not inflated.
5. **Abuse paths.** Attacker goal, entry point, boundary crossed, asset affected. Few and specific beats many and generic.
6. **Evidence requirements.** Decide in advance what proof ends a hypothesis: the class proof standards in `references/validation-and-proof.md`, plus supported platforms or APIs and a reproducible path to impact.
7. **Exclusions.** Behavior that is documented, intended, caller misuse, or a known limitation. Wrong output that has no security effect is not a vulnerability (validator.js rule).
8. **Confirm assumptions with the user** that change ranking: deployment model, auth, tenancy, exposure. Ask one to three targeted questions, then wait. If unanswered, list the assumptions that remain and how they affect priority.
9. **Save** as `<target>-threat-model.md` outside the target tree (or `THREAT_MODEL.md` when you are contributing it upstream). Update it when entry points or trust boundaries change.

## Template

```markdown
# Threat model: <target>
## Scope
In: ... Out: ... Source of scope: <policy link>
## System
Components / data stores / integrations / runtime model
## Trust boundaries
| From | To | Protocol/auth | Validation | Notes |
## Assets
## Attacker model
Can: ... Cannot: ...
## Abuse paths
| # | Goal | Entry point | Boundary crossed | Asset | Likelihood | Impact | Priority |
## Evidence requirements
## Exclusions (documented, intended, caller misuse)
## Assumptions and open questions
```

## Priority guidance (illustrative)

- High: pre-auth RCE, authentication bypass, cross-tenant access, sensitive-data exfiltration, token or key theft, config or model integrity compromise, sandbox escape.
- Medium: targeted DoS of a critical component, partial data exposure, rate-limit bypass with measured impact, log poisoning that affects detection.
- Low: low-sensitivity disclosure, noisy DoS with an easy mitigation, anything needing an unlikely precondition.

## Lifecycle habits from Patch the Planet

- Keycloak's maintainers now write a threat model for each new feature, and found weaknesses in experimental features before they were supported. When a program ships a new feature, new-feature surfaces are the best place to hunt: the model is least tested there.
- Review the model with someone who owns the system when you can. An unreviewed model is a hypothesis.
- If the program publishes a threat model, security policy or "what we do not consider a vulnerability" page, treat it as binding and cite it in the report.
