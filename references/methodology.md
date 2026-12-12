# Methodology

## 0. Scope capture (do this before touching anything)

Record in a notes file:
- Program name, platform, policy URL, last-read date.
- In-scope assets (domains, wildcards, apps, IP ranges, repos) and explicit out-of-scope assets.
- Excluded bug classes (commonly: self-XSS, missing security headers, clickjacking without sensitive action, rate limiting, SPF/DMARC, version disclosure, automated scanner output without PoC).
- Testing rules: request-rate limits, required headers or User-Agent, test account policy, banned techniques (DoS, social engineering, physical, brute force).
- Safe harbor and disclosure rules. Payout and severity table (VRT, CVSS, or custom).
- Special instructions: test environments, credentials, staging domains.

If an asset is not clearly in scope, do not test it. Ask the user.

## 1. Recon

Goal: a list of what exists and how it behaves, not a pile of tool output.

**Assets**
- Passive subdomain enumeration (certificate transparency, passive DNS, archives), then resolve and probe for live HTTP.
- Keep only in-scope hosts. Wildcard scope does not cover unrelated acquisitions unless listed.
- Fingerprint tech (server, framework, CDN/WAF, auth provider). Tech decides which bug classes are likely.
- Port scan only if the program permits it and only on in-scope IPs.

**Content and endpoints**
- Crawl the app logged in as each role. Capture traffic in a proxy.
- Pull historical URLs (web archive, common crawl) for forgotten endpoints and parameters.
- Read JavaScript bundles for routes, API paths, feature flags, hardcoded keys, and client-side authorization logic. Source maps are gold when exposed.
- Brute-force content discovery with sensible wordlists and low rate.
- Read public API docs, OpenAPI/Swagger, GraphQL schema (introspection or field suggestions).

**Roles and state**
- Create at least two accounts per role you can obtain. Map what each role can do. Most access control bugs come from the gap between the UI and the API.

**Prior art**
- Search disclosed reports for the product, vendor or framework: `node scripts/search-h1.mjs "<product>"`.
- Check the program's disclosed reports and changelog for patterns that suggest repeated weaknesses.

## 2. Hypothesis-driven testing

Pick a hypothesis from what the app does, not from a scanner's list.

| If the app has... | Test first |
|---|---|
| Object IDs in URLs, JSON, GraphQL | IDOR/BOLA, mass assignment, GraphQL authz |
| URL fetch (webhooks, imports, previews, avatars, PDF/HTML renderers) | SSRF, file read via `file://`, DNS rebinding |
| Search, filters, sort params | SQL/NoSQL injection, reflected XSS |
| Rich text, profile fields, filenames, comments | Stored XSS, template injection, CSV injection |
| File upload or processing (images, docs, archives) | Upload bypass, ImageMagick/ExifTool, SVG XSS, zip slip, XXE in office docs |
| Login, SSO, password reset, invitations | OAuth redirect and state flaws, token handling, host header poisoning, ATO chains |
| Payments, coupons, quotas, one-time actions | Race conditions, business logic, price and quantity tampering |
| Multi-tenant features | Cross-tenant access, org ID in headers |
| Reverse proxy + app server, CDN | Smuggling, cache poisoning and deception, host header |
| Mobile app | Hardcoded secrets, exported components, deep links, cert pinning bypass for API testing |
| Cloud assets | Public buckets, exposed metadata, dangling DNS, leaked keys |

Time-box each hypothesis. Write down what you tried and the result, including negative results, so you do not repeat work.

## 3. Minimal reproduction

1. Reduce to the smallest request that shows the issue. Remove headers and parameters until it stops working, then add back the last one.
2. Capture the control request.
3. Replay in a clean client (curl or a fresh browser profile).
4. Keep raw captures. Redact tokens and PII before putting them in a report.

## 4. Impact assessment

Ask: who can do this (unauthenticated, any user, privileged), to whom (any victim, targeted victim), with what interaction, and what do they get (read, write, execute, availability)?
Try to find the strongest legitimate demonstration with the least harm: your own second account, a harmless marker, one record.

## 5. Reporting

Use `report-template.md`. Run the proof gate and the lint script. Submit one issue per report unless findings are truly the same root cause. Check for duplicates first.

## 6. After submission

- Respond to triage questions with data, not defensiveness.
- Retest after a fix claim and report bypasses as new findings referencing the original.
- Keep a private log of finding, evidence, status and payout for your own tracking.

## Habits that separate signal from slop

- Learn the protocol or component the bug lives in (HTTP semantics, URL parsing, same-origin policy, OAuth flows, JWT structure, template engines). Read the spec or source when a behavior surprises you.
- Prefer a few deep tests over wide shallow scans.
- When an LLM or scanner suggests a payload, run it yourself and read the response before believing it.
- Keep a personal list of "behaviors that look like bugs but are not" (see each playbook's false-positive section).

## Added phases (Trail of Bits practices)
Insert these into the workflow above.
- **After 0 (scope):** write the threat model (`references/threat-model.md`). Treat the program policy as the model.
- **Before 3 (minimal reproduction):** triage each lead against the seven brocards (`references/triage-brocards.md`). Drop or ask for evidence early.
- **After 3:** reproduce on unmodified code with a control. Another session or person confirms from the raw receipts only, not your reasoning (`references/fix-verification-and-patching.md`).
- **Before 5 (report):** run the false-positive gates (`references/false-positive-verification.md`) and hunt variants of the root cause (`references/variant-analysis.md`).
- **In 6 (after submission):** when the fix lands, retest it with three-arm proof and root-cause variants, and check that legitimate behavior still works.
- **Source or release diffs:** use `references/differential-review.md`.
- **Unfamiliar source:** read it function by function and write assumptions before hypothesizing (`audit-context-building`, vendored).
- **Hunt log:** keep one line per hypothesis: tested, result, evidence status (confirmed, partial, unresolved, dismissed with brocard number). Unresolved is not the same as clean.
