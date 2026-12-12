# Cloud, secrets, subdomain takeover

## Mechanism you must be able to explain
- **Subdomain takeover:** a DNS record (CNAME, A, NS) points to a third-party resource that no longer exists or is unclaimed (S3 bucket, GitHub Pages, Heroku, Azure, Shopify, Fastly, Zendesk). Anyone who registers that resource serves content on the victim's subdomain, inheriting cookies scoped to the parent domain and trust in CSP/CORS/OAuth allowlists. Takeover is possible only if the provider allows claiming the name.
- **Public cloud storage:** buckets or blobs readable or writable by anonymous or any authenticated user (ACL or policy misconfiguration).
- **Leaked secrets:** API keys, tokens, private keys, credentials in JS bundles, mobile apps, public repos, container images, `.git`, `.env`, backups, source maps, CI logs.
- **Exposed services and metadata:** unauthenticated Elasticsearch, Redis, Jenkins, Kubernetes dashboards, Docker API, admin panels, debug endpoints, `/server-status`, actuator endpoints.

## How to confirm
1. Takeover: record the DNS chain (`dig`), the provider fingerprint (error page), and show that the name is unclaimed. Claim it only if the program allows and serve a harmless proof page (an unobtrusive file at an obscure path, not the index). Document the claim, then release or leave per program instruction.
2. Buckets: use read-only operations (list or head an object). Do not download data beyond one benign file. Test write only with a uniquely named empty or marker file when the program allows it, and delete it.
3. Secrets: identify what the key is (provider patterns), whether it is live with a minimal read-only call (for example whoami or token introspection), and its scope. Stop there. Do not use it for further access. See keyhacks-style verification.
4. Exposed services: show unauthenticated access with a single harmless request (version or health), not data.
5. Check that the asset belongs to the target. A key for a third-party SaaS that the target uses may still count; a key from an unrelated project does not.

## Escalate and chain
Takeover plus cookies scoped to the parent domain or OAuth redirect allowlists. Secret with write permissions. Bucket serving JS used by the main app (write access means supply-chain style XSS).

## Legitimate impact claims
Name what the secret or resource controls, shown by minimal verified calls, and whether data or functions are reachable by an anonymous attacker.

## False positives
- Public API keys designed to be public (Google Maps with restrictions, Stripe publishable keys, Sentry DSN).
- Test or revoked credentials.
- Bucket list denied but object names guessable only via brute force (not a finding without data exposure).
- "Takeover" where the provider verifies domain ownership.

## Prior art
`node scripts/search-h1.mjs takeover`, `node scripts/search-dataset.mjs tools s3`, `node scripts/search-dataset.mjs links "subdomain takeover"`.


## See also
Backend-as-a-service rules and shipped keys: eferences/vulns/firebase-baas.md. Insecure defaults and fallback secrets in source: eferences/vulns/insecure-defaults.md. CI and Actions secrets: eferences/vulns/ci-agentic-actions.md.
