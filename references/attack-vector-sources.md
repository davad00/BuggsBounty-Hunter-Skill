# Attack-vector research sources

Research register for [attack-vector discovery](attack-vector-discovery.md) and the [1,250-item catalog](attack-vectors.md). Accessed 2026-12-14. Entries are paraphrased research notes with links for attribution; follow the originals for complete methods and licensing. Content was rephrased for compliance with licensing restrictions.

## How the sources were used

- Stable standards supply coverage and vocabulary, not proof that any target is vulnerable.
- Current research supplies mechanisms for variant generation, differential testing and anomaly-driven discovery.
- A source is not an endorsement to run a technique. Program scope, safety and evidence gates apply to every catalog item.
- Exact version-specific ASVS identifiers should be copied from the official ASVS 5.0.0 data when needed; this catalog deliberately does not invent requirement IDs.

## Source register

<a id="s01"></a>

### S01 · OWASP Application Security Verification Standard 5.0.0

- **Publisher:** OWASP
- **URL:** https://asvs.owasp.org/
- **Published:** 2025-05-30
- **Used for:** Version-pinned verification requirements; cite v5.0.0 IDs when adding requirement mappings.

<a id="s02"></a>

### S02 · OWASP Web Security Testing Guide, latest

- **Publisher:** OWASP
- **URL:** https://owasp.org/www-project-web-security-testing-guide/latest/
- **Used for:** Web test categories, entry-point mapping, identity, authorization, session, input and API testing.

<a id="s03"></a>

### S03 · OWASP Top 10:2025

- **Publisher:** OWASP
- **URL:** https://owasp.org/Top10/2025/
- **Used for:** Awareness taxonomy; adds supply-chain failures and exceptional-condition handling to the 2025 edition.

<a id="s04"></a>

### S04 · OWASP API Security Top 10, 2023 edition

- **Publisher:** OWASP
- **URL:** https://owasp.org/API-Security/editions/2023/en/0x11-t10/
- **Used for:** Object, function and property authorization, resource consumption, sensitive flows, SSRF and inventory risks.

<a id="s05"></a>

### S05 · OWASP Mobile Application Security Verification Standard

- **Publisher:** OWASP
- **URL:** https://mas.owasp.org/MASVS/
- **Used for:** Storage, crypto, auth, network, platform, code, resilience and privacy control groups.

<a id="s06"></a>

### S06 · OWASP Mobile Application Security Testing Guide

- **Publisher:** OWASP
- **URL:** https://mas.owasp.org/MASTG/
- **Used for:** Mobile test cases and platform techniques mapped to MASVS controls.

<a id="s07"></a>

### S07 · OWASP GraphQL Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/GraphQL_Cheat_Sheet.html
- **Used for:** Resolver authorization, input validation, query cost, batching and insecure defaults.

<a id="s08"></a>

### S08 · RFC 9700: Best Current Practice for OAuth 2.0 Security

- **Publisher:** IETF
- **URL:** https://www.rfc-editor.org/rfc/rfc9700.html
- **Published:** 2025-01
- **Used for:** Redirect URI, code injection, mix-up, PKCE downgrade, token replay, sender constraining and browser-flow threats.

<a id="s09"></a>

### S09 · RFC 8725: JSON Web Token Best Current Practices

- **Publisher:** IETF
- **URL:** https://www.rfc-editor.org/rfc/rfc8725.html
- **Published:** 2020-02
- **Used for:** Algorithm, key selection, audience, issuer and cryptographic validation requirements.

<a id="s10"></a>

### S10 · Web Authentication: Level 3

- **Publisher:** W3C
- **URL:** https://www.w3.org/TR/webauthn-3/
- **Used for:** Relying-party, challenge, origin, credential and authenticator security model.

<a id="s11"></a>

### S11 · OWASP SAML Security Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html
- **Used for:** SAML message, signature, recipient, audience, destination and XML-processing controls.

<a id="s12"></a>

### S12 · OWASP SQL Injection Prevention Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- **Used for:** Parameterized queries and safe handling of query structure.

<a id="s13"></a>

### S13 · OWASP OS Command Injection Defense Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
- **Used for:** Avoiding shell interpretation and separating commands from data.

<a id="s14"></a>

### S14 · OWASP Cross Site Scripting Prevention Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- **Used for:** Context-specific output encoding and safe DOM handling.

<a id="s15"></a>

### S15 · OWASP Server-Side Request Forgery Prevention Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- **Used for:** Outbound destination policy, redirects, DNS and network-layer controls.

<a id="s16"></a>

### S16 · HTTP/1.1 must die: the desync endgame

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/http1-must-die
- **Published:** 2025-08-06
- **Used for:** Parser-discrepancy discovery, HTTP/2 downgrade, implicit-zero and Expect-based desync research.

<a id="s17"></a>

### S17 · Practical Web Cache Poisoning

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/practical-web-cache-poisoning
- **Used for:** Unkeyed inputs, cache keys and safe cache-buster methodology.

<a id="s18"></a>

### S18 · Web Cache Entanglement: Novel Pathways to Poisoning

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/web-cache-entanglement
- **Used for:** CDN, framework and internal cache-key differentials.

<a id="s19"></a>

### S19 · OWASP File Upload Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- **Used for:** Allowlists, storage, filenames, content validation and processing boundaries.

<a id="s20"></a>

### S20 · OWASP XML External Entity Prevention Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html
- **Used for:** Disable unsafe DTD/entity behavior and use parser-specific controls.

<a id="s21"></a>

### S21 · Business logic vulnerabilities

- **Publisher:** PortSwigger
- **URL:** https://portswigger.net/web-security/logic-flaws
- **Used for:** Invariant, workflow, trust and state-transition testing.

<a id="s22"></a>

### S22 · Smashing the state machine: web race conditions

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/smashing-the-state-machine
- **Published:** 2023-09-18
- **Used for:** Single-packet timing, multi-endpoint races and sub-state discovery.

<a id="s23"></a>

### S23 · AWS IAM confused deputy guidance

- **Publisher:** AWS
- **URL:** https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
- **Used for:** Cross-service delegation, external IDs and confused-deputy conditions.

<a id="s24"></a>

### S24 · AWS EC2 Instance Metadata Service documentation

- **Publisher:** AWS
- **URL:** https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-IMDS-new-instances.html
- **Used for:** IMDSv2, token requirements, hop limits and metadata exposure controls.

<a id="s25"></a>

### S25 · GitHub Actions secure use reference

- **Publisher:** GitHub
- **URL:** https://docs.github.com/actions/security-guides/security-hardening-for-github-actions
- **Used for:** Untrusted contexts, token permissions, third-party actions and runner hardening.

<a id="s26"></a>

### S26 · OpenSSF npm supply-chain best practices

- **Publisher:** OpenSSF
- **URL:** https://openssf.org/blog/2022/09/01/npm-best-practices-for-the-supply-chain/
- **Used for:** Dependency provenance, lockfiles, install scripts, maintainer and registry risks.

<a id="s27"></a>

### S27 · OWASP Top 10 for LLM Applications 2025

- **Publisher:** OWASP GenAI Security Project
- **URL:** https://owasp.org/www-project-top-10-for-large-language-model-applications/assets/PDF/OWASP-Top-10-for-LLMs-v2025.pdf
- **Published:** 2024-11-18
- **Used for:** Prompt injection, data disclosure, supply chain, poisoning, output handling, agency and retrieval risks.

<a id="s28"></a>

### S28 · Model Context Protocol security best practices

- **Publisher:** MCP
- **URL:** https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices
- **Used for:** Confused deputy, authorization, token audience/passthrough, sessions and local-server boundaries.

<a id="s29"></a>

### S29 · Top 10 web hacking techniques of 2025

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/top-10-web-hacking-techniques-of-2025
- **Published:** 2026-02-05
- **Used for:** Parser differentials, HTTP/2 CONNECT, XS-Leaks, internal caches, Unicode, ORM leaks, redirect-loop SSRF and error-based SSTI.

<a id="s30"></a>

### S30 · ORM Leaking More Than You Joined For

- **Publisher:** elttam
- **URL:** https://www.elttam.com/blog/leaking-more-than-you-joined-for
- **Published:** 2026-03-24
- **Used for:** User-controlled filter expressions, relationship traversal and sensitive-attribute inference.

<a id="s31"></a>

### S31 · SOAPwn: .NET HTTP client proxies and WSDL

- **Publisher:** watchTowr Labs
- **URL:** https://labs.watchtowr.com/soapwn-pwning-net-framework-applications-through-http-client-proxies-and-wsdl/
- **Published:** 2025-12-10
- **Used for:** URI-scheme confusion and dynamic WSDL/proxy trust boundaries.

<a id="s32"></a>

### S32 · Novel SSRF Technique Involving HTTP Redirect Loops

- **Publisher:** Assetnote / Searchlight Cyber
- **URL:** https://www.slcyber.io/research/novel-ssrf-technique-involving-http-redirect-loops
- **Published:** 2025-07-01
- **Used for:** Redirect/status state machines and error paths can turn blind outbound fetches into response oracles.

<a id="s33"></a>

### S33 · HTTP2-CONNECT-Tunnel research tool

- **Publisher:** fl0mb
- **URL:** https://github.com/fl0mb/HTTP2-CONNECT-Tunnel
- **Used for:** Research artifact for authorized HTTP/2 CONNECT authority and proxy testing.

<a id="s34"></a>

### S34 · OWASP Secrets Management Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- **Used for:** Secret lifecycle, storage, rotation, logging and access controls.

<a id="s35"></a>

### S35 · OWASP Kubernetes Top 10

- **Publisher:** OWASP
- **URL:** https://owasp.org/www-project-kubernetes-top-ten/2022/en/src/
- **Used for:** Workload, identity, secrets, network and policy risks in Kubernetes.

<a id="s36"></a>

### S36 · PortSwigger Web LLM attacks

- **Publisher:** PortSwigger
- **URL:** https://portswigger.net/web-security/llm-attacks
- **Used for:** Indirect prompt injection, excessive agency, insecure output handling and AI-scanner attack surface.

<a id="s37"></a>

### S37 · OWASP CI/CD Security Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/CI_CD_Security_Cheat_Sheet.html
- **Used for:** Pipeline identity, untrusted code, artifact, runner and deployment controls.

<a id="s38"></a>

### S38 · OWASP GitHub Actions Security Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/GitHub_Actions_Security_Cheat_Sheet.html
- **Used for:** Event context, privileged triggers, expression and allowlist risks.

<a id="s39"></a>

### S39 · SLSA specification: security levels and provenance

- **Publisher:** OpenSSF / SLSA
- **URL:** https://slsa.dev/spec/v1.0/levels
- **Used for:** Build provenance, source/build integrity and artifact verification.

<a id="s40"></a>

### S40 · SAML Roulette: round-trip and namespace parser differentials

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/saml-roulette-the-hacker-always-wins
- **Published:** 2025-03-18
- **Used for:** Serialize/reparse differentials and namespace handling in SAML libraries.

<a id="s41"></a>

### S41 · Can AI do novel security research? HTTP Terminator

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/can-ai-do-novel-security-research
- **Published:** 2026-08-05
- **Used for:** Human/AI ideation, micro-inspiration, anomaly cascades and the limits of autonomous research.

<a id="s42"></a>

### S42 · How to build custom scanners for web security research automation

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/how-to-build-custom-scanners-for-web-security-research-automation
- **Published:** 2023-10-03
- **Used for:** Automate the earliest probe, retain unexpected outcomes, use canaries/gadgets and iterate triage.

<a id="s43"></a>

### S43 · Hunting evasive vulnerabilities

- **Publisher:** PortSwigger Research
- **URL:** https://portswigger.net/research/hunting-evasive-vulnerabilities
- **Updated:** 2025-02-07
- **Used for:** Overlooked-surface and research-method guidance; not a checklist of ready-made findings.

<a id="s44"></a>

### S44 · OWASP Workload Identity Federation Cheat Sheet

- **Publisher:** OWASP
- **URL:** https://cheatsheetseries.owasp.org/cheatsheets/Workload_Identity_Federation_Cheat_Sheet.html
- **Used for:** OIDC trust policies, claims, token exchange and untrusted-job boundaries.
