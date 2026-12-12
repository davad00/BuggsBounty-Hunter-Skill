# Insecure defaults, fail-open behavior and footgun APIs

Adapted from the Trail of Bits `insecure-defaults` and `sharp-edges` skills (vendored, with language-specific footgun references for C, C#, Go, Java, JavaScript, Kotlin, PHP, Python, Ruby, Rust and Swift). Use on open-source targets, self-hosted products in scope, config schemas, docs, and default deployments. For black-box targets, the same ideas apply to default accounts, debug endpoints and unconfigured features.

## The test

The insecure state is what happens when configuration is **absent**. Read the default, not the flag name: `REQUIRE_AUTH` defaulting to `'false'` requires nothing. A finding needs both halves: the weak value is the one used when unconfigured, and a lower-privileged party can reach the consequence.

## Five report-worthy categories

| Category | Report when | Skip when |
|---|---|---|
| Fail-open security switches | Unconfigured value disables auth, CSRF, TLS verification, CORS restriction, rate limits | The default is secure, or the flag is never consulted at enforcement |
| Fallback secrets | `env.get('SECRET', 'dev-secret')`, `process.env.X \|\| 'admin123'`, `ENV.fetch('X','fallback')` feeds signing, encryption, sessions, tokens | Random per-boot values, cache keys. `env['X']` that crashes when missing is the safe form |
| Default credentials | A literal credential that a running deployment can log in with, including accounts seeded at first boot | Accounts disabled or forced to reset; credentials in docs and test fixtures |
| Permissive access | `ACL='public-read'`, mode `0o666` on sensitive files, `Access-Control-Allow-Origin: *` with credentials | Public CDN assets with a stated reason, loopback-only dev servers |
| Debug and introspection | Stack traces in responses, GraphQL introspection and playground in production, debug endpoints enabled by default | Verbose logs that go only to a root-only file |
| Weak crypto at a security use | MD5/SHA1/DES/ECB for passwords, tokens, signatures | Checksums, ETags, cache keys. The algorithm alone is not the finding; trace the use |

The decisive question for secrets: **does the app run with the fallback?** `get(X, Y)` runs; `X[...]` crashes.

## Sharp edges: designs that invite misuse

The "pit of success": secure usage should be the path of least resistance. These API and config shapes recur.

| Pattern | Example | Look for |
|---|---|---|
| Untrusted input chooses the algorithm | JWT `alg: none`, RS256 to HS256 confusion | Parameters named `algorithm`, `mode`, `cipher`, `hash_type` |
| Zero or empty means "off" or "infinite" | `lifetime=0`, `max_attempts=0`, `key=""` | What happens at 0, empty, null, negative? |
| Silent failure | Verify function that returns false vs raises; ignoring errors, fail-open `try/except: pass` | Return values that callers forget to check |
| Stringly-typed security | Roles, permissions or URLs as free strings | Comparison with `==`, prefix match, case |
| Dangerous options one flag away | `verify=False`, `rejectUnauthorized: false`, `--insecure` | Where a "temporary" flag reached production |
| Config combinations that defeat each other | CORS `*` plus credentials; auth on, but middleware order skips it | Interactions, not single options |
| Misleading names | `sanitize()`, `is_safe()` that only trims | Behavior vs name |
| Primitive exposed instead of safe high-level API | Raw nonce or IV choice, manual padding | Anything that asks the caller to be a cryptographer |

When these lead to a bounty finding, show the concrete deployment path: a default install, a documented quick-start config, or a hosted instance that exhibits it. "Developers could misuse this API" is hardening advice, not a vulnerability, unless the project's own code or a default configuration is exposed (brocard 1 and 3).

## How to hunt

1. Read the config loader first: every env var and its default. `rg -n "getenv|environ|process\.env|ENV\.fetch|viper\.|config\." `.
2. Read bootstrap and migration code: seeded users, tokens, API keys, certificates.
3. Check Dockerfiles, docker-compose, Helm charts, `.env.example` and "quick start" docs: people deploy what the docs show.
4. For hosted targets, probe documented default paths (`/admin`, `/debug`, `/actuator`, `/graphql`, `/.well-known`, `/server-status`) only within scope and rate limits.
5. Verify each candidate by running the default install locally when the product is open source. A candidate that is unreachable in the default deployment fails brocard 3.

## Severity honesty

A default credential on a vendor's hosted production system is critical. The same credential in an optional demo image is low unless the image is the documented default deployment. State which deployment you tested.
