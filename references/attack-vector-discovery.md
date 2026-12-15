# Attack-vector discovery system

Purpose: generate **existing and new attack-vector hypotheses** from a target's actual features, then spend proof effort only where scope, reachability and evidence justify it. The companion [catalog](attack-vectors.md) contains **1,250 itemized hypotheses in 25 families**. The [source register](attack-vector-sources.md) records the standards and research used.

The catalog is a coverage matrix: 250 mechanisms crossed with five context surfaces per family. That produces 1,250 concrete checks, not 1,250 universally applicable weaknesses. The preconditions and kill conditions are part of each item; a mismatched surface is a kill, not a finding.

This is a discovery mechanism, not an autonomous scanner. `scripts/vectors.mjs` is offline: it reads local JSON and never sends a request. A catalog entry is not a lead, a scanner result is not a finding, and a model suggestion is not evidence.

## Validity ladder

| Rung | Meaning | Required evidence | State |
|---|---|---|---|
| H0 · Catalog hypothesis | A known mechanism might apply | Catalog entry and applicable feature | Not target-specific |
| H1 · Scoped hypothesis | The asset, technique and attacker are in scope | Policy excerpt, asset, role, feature and safety constraints | `research: lead` only after recording |
| H2 · Reachable hypothesis | The feature exists and the attacker can reach it | Read-only observation, supplied traffic, source trace or local route map | Still a lead; name unknowns |
| H3 · Mechanism supported | Source/spec shows the dangerous decision is possible | Exact source lines or protocol behavior and a threat model | `source_confirmed` where the state model allows it |
| H4 · Reproduced | A controlled test reached the behavior | Test/control pair, environment, version and recorded raw evidence | `local_reproduced` or `live_verified` as applicable |
| H5 · Reportable finding | Impact and all claimed links are demonstrated | Proof gates, false-positive gates, independent review and prior-art check | Finding workflow; never automatic submission |

“Valid” has no target-independent meaning. An entry is a strong hypothesis when its preconditions match, its mechanism is reachable and its control discriminates. It becomes valid only through evidence on the named target.

## Inputs: build a feature and trust graph

Use supplied traffic, source, configuration and documentation. Do not invent components. Record unknown values as unknown.

```yaml
schema: 1
program: <name and policy reference>
scope:
  in: []
  out: []
  excluded_classes: []
  rate_limits: null
  banned_techniques: []
environment: local | synthetic | staging | production
roles: [anonymous, user, admin]
tenants: []
features:
  object_ids: false
  multi_tenant: false
  login: false
  sso: false
  graphql: false
  file_upload: false
  url_fetch: false
  payments: false
  webhooks: false
  websockets: false
  mobile: false
  cloud: false
  ci: false
  llm: false
  mcp: false
  queues: false
assets: []
trust_boundaries: []
entry_points: []
unknowns: []
```

For each entry point, capture the protocol, principal, tenant, object reference, parser chain, state change and downstream identity. For each trust boundary, capture who or what is trusted, what is validated and where the decision occurs.

## The discovery loop

### 1. Scope and threat model

Record policy, excluded classes, rate limits, test accounts and data rules. Name the attacker and assets. Stop if authorization or safety is unclear. Apply `threat-model.md` and `triage-brocards.md` before proof work.

### 2. Generate broad hypotheses cheaply

Select catalog families from observed features:

| Observed feature | Start with families |
|---|---|
| Object IDs, exports, mobile API | `bola`, `api-rest`, `graphql-realtime` |
| Multiple roles or tenants | `function-tenant`, `bola`, `cloud-iam`, `async-events` |
| Login, recovery, passkeys | `auth-session`, `oauth-oidc`, `saml-federation` |
| Search/filter/sort | `sql-nosql`, `api-rest`, `novel-research` |
| URL fetch, imports, previews | `ssrf-outbound`, `webhooks-integrations`, `file-parser` |
| Upload, documents, archives | `file-parser`, `xss-client`, `ssrf-outbound` |
| CDN, proxy, framework cache | `http-cache`, `novel-research` |
| GraphQL or WebSocket | `graphql-realtime`, `browser-boundary` |
| Checkout, credits, workflow | `business-logic`, `race-replay` |
| Cloud, queues, serverless | `cloud-iam`, `async-events`, `secrets-crypto` |
| Mobile application | `mobile`, `auth-session`, `api-rest` |
| CI/CD or dependencies | `ci-supply`, `code-command` |
| LLM/RAG/agent/MCP | `llm-rag`, `mcp-agent`, `browser-boundary` |
| Source or release diff | `novel-research`, `code-command`, `ci-supply` |

Example:

```sh
node scripts/vectors.mjs plan \
  --scope "program policy URL, read 2026-12-14" \
  --environment local \
  --features object-ids,multi-tenant,graphql,url-fetch \
  --roles anonymous,user,admin \
  --limit 40 --json
```

The plan is coverage-ordered, not severity-ranked. It does not probe anything.

### 3. Search prior art and deduplicate

Search the catalog, existing playbooks, disclosed reports and the program's known issues. Merge candidates that share a root cause. Keep a “searched / not found / not searched” record. Do not use prior art as proof or as a reason to skip a novel variant.

```sh
node scripts/vectors.mjs search "tenant graphql export"
node scripts/vectors.mjs show AV-BOLA-005
node scripts/search-h1.mjs "graphql authorization"
```

### 4. Apply the first cheap kill

Before a payload or elaborate setup, ask:

1. Is the feature present and reachable by the named attacker?
2. Is the object private, the action sensitive or the boundary real?
3. Is the behavior documented, standard or explicitly excluded?
4. Does the caller already have the privilege required to cause the outcome?
5. Can a control distinguish the hypothesis from normal behavior?

Record `dormant`, `local_only` or `killed` where the state model applies. A route that cannot be reached is not a production finding.

### 5. Run the smallest discriminating experiment

Use an owned account, object, tenant, file, canary and environment. Change one variable. Capture:

- the exact request or source path;
- a reached marker proving the relevant code or behavior ran;
- the test response or state;
- the control response or state;
- environment, version, time and tool version;
- unknowns and alternate explanations.

For access control, use two owned principals and compare A-to-B with A-to-A and B-to-B. For parser issues, compare both parsers. For race conditions, compare sequential and concurrent arms. For LLM features, record model/version and repeat enough times to report a success rate rather than a single anecdote.

### 6. Prove or kill

Run `false-positive-verification.md`, `validation-and-proof.md`, `triage-brocards.md` and the relevant class playbook. Record negative and inconclusive results. Do not turn “not reproduced” into “not vulnerable.”

### 7. Expand by root cause, not payload cosmetics

After a confirmed behavior, apply these operators one at a time:

| Operator | Question |
|---|---|
| Principal | Does another role, tenant or anonymous caller reach the same decision? |
| Object | Do sibling IDs, child objects, versions, shares or exports use the same check? |
| Entry point | Do REST, GraphQL, WebSocket, mobile, batch or legacy routes reach the same sink? |
| Representation | Do JSON, form, XML, multipart or transcoded forms take a different path? |
| Method/verb | Do read, update, delete, override or RPC methods share the policy? |
| Parser | Do proxy, framework, library and consumer interpret the value identically? |
| State | Do pending, revoked, expired, archived, deleted or partially completed states behave differently? |
| Time | Is there a check/use window, replay window or stale-event path? |
| Cache | Does the key omit identity, tenant, representation or a content-varying input? |
| Identity | Are issuer, audience, subject, external ID and tenant bound at each hop? |
| Output | Does the same source reach HTML, logs, a query, template, shell, URL or another interpreter? |
| Composition | Does a limited primitive become a boundary crossing when combined with one other proven link? |

Stop when new candidates no longer share the root cause or when results become mostly noise. Variants belong to the same finding where appropriate.

## New-vector discovery

New vectors usually come from a violated assumption, not from mutating a payload list. Use these loops on local replicas or explicitly authorized research environments.

### Differential loop

1. Choose two components that should agree: proxy/app, validator/consumer, gateway/subgraph, sanitizer/browser, ORM/API contract, signer/verifier or native/transcoded protocol.
2. Generate a small grammar-aware corpus around boundaries, not a payload dump.
3. Compare parsed meaning, identity, policy decision and side effects.
4. Keep anomalies even when they do not match an expected vulnerability class.
5. Trace the anomaly to a security-relevant asset before calling it a lead.

### Anomaly journal

```yaml
id: ANOM-0001
observation: <measured difference>
expected_model: <what the two components should do>
components: []
reproduction: <minimal local steps>
control: <comparison that can disprove the hypothesis>
security_invariant: <asset and boundary>
candidate_root_causes: []
next_experiment: <one variable>
status: unresolved | killed | promoted
evidence: []
```

### Metamorphic and state-model loop

Define relations that should hold: the same operation across roles must differ only by authorization; equivalent encodings must produce the same canonical object; replaying an old event must not regress state; a cached private response must never cross identity. Generate sequences, not just single inputs.

### Gadget and canary loop

Find harmless features that reveal a reached behavior: reflected request markers, unique job IDs, test-only cache entries, non-sensitive health responses, local object callbacks or synthetic canaries. Gadgets reduce ambiguity; they do not establish impact by themselves. Avoid touching other users' traffic or data.

### Human/AI research loop

Use AI to propose model violations, parser pairs, state transitions and experiment designs. Require the agent to return the observation that would falsify each idea. Run the smallest local experiment, feed back raw results and keep a human gate before any external or state-changing action. Autonomous exploitation and unattended production scanning are outside this mechanism.

## Tooling map

| Need | Offline/local input | Output |
|---|---|---|
| Catalog selection | Feature list, scope reference, environment | `vectors.mjs plan --json` |
| Catalog search | Keywords or a vector ID | `vectors.mjs search`, `show` |
| Endpoint/role map | Supplied proxy history, OpenAPI, GraphQL schema | Entry-point and role matrix |
| Source/sink map | Source tree, Semgrep, CodeQL, code graph | Exact source paths and callers |
| Parser differential | Local implementations and boundary corpus | Parsed-structure diff and anomaly record |
| Browser boundary | Clean browser profiles and local test pages | DOM, storage, cookie, origin and side-channel evidence |
| Race/state testing | Local replica or authorized sandbox | Sequential/concurrent arms and final invariant |
| Mobile | Owned emulator/device and app build | Component, storage, link and network observations |
| CI/CD | Workflow/source review and owned disposable repo | Trigger, input, privilege and reachability trace |
| LLM/MCP | Fixed model, synthetic canaries, test tools | Untrusted source, privilege, concrete test harm, success rate |
| Prior art | Local report indexes and public writeups | Duplicate candidates and variant ideas |
| Evidence | `evidence.mjs`, raw redacted records | Hash, environment, command and result class |

Prefer read-only and local tools. Read what a tool sends before any authorized external use. Tool output is a lead until a control and raw evidence say otherwise.

## Prioritization

Use `lead-prioritization.md` plus these discovery-specific factors:

- **Model violation:** a crisp broken invariant beats a vague “interesting” response.
- **Discriminating power:** prefer tests whose control can kill the idea quickly.
- **Reachability:** a real role and route beat a theoretical code path.
- **Blast radius:** cross-tenant, cross-user and privileged-identity boundaries rank above cosmetic issues.
- **Novelty:** a new mechanism or under-tested composition ranks above a duplicate payload variant.
- **Proof cost:** cheap source confirmation or a local reached marker comes before a long chain.
- **Safety:** stop when the next step needs real data, destructive behavior, high volume or out-of-scope infrastructure.

Do not assign CVSS to a hypothesis. Score only demonstrated impact.

## Output artifacts

For each hunt, produce:

1. Scope and threat-model excerpt.
2. Feature/trust graph and unknowns.
3. Candidate IDs with family, preconditions and applicability.
4. Prior-art/duplicate search record.
5. One hunt-log line per experiment: changed variable, result, control, evidence, state and kill/next step.
6. Confirmed root cause and variant axes.
7. Not-tested list and unresolved anomalies.

For a candidate promoted to a finding, use the normal finding layout and evidence workflow. For a novel dead end, retain the anomaly journal so future releases can restart from new facts rather than repeating the same checks.

## Coverage and quality checks

Run:

```sh
node scripts/build-vector-catalog.mjs --check
node scripts/vectors.mjs validate
node --test tests/attack-vectors.test.mjs
```

The checks enforce 25 families, 50 items per family, 1,250 unique IDs and titles, complete preconditions/control/kill/evidence fields, valid source references and no unexpanded templates. They check structure, not vulnerability truth.
