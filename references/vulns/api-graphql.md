# API and GraphQL

## Mechanism you must be able to explain
APIs expose object and function access directly, so authorization must be enforced per endpoint and per field. Typical failures: BOLA/BFLA (see `idor-access-control.md`), excessive data exposure (server returns full objects and the UI hides fields), mass assignment, missing rate limits on sensitive actions, old API versions left live, verbose errors, unauthenticated debug or admin routes, weak API key handling.
GraphQL adds: introspection and field suggestions revealing the schema, deep or aliased queries for resource exhaustion and brute force (alias batching bypasses per-request rate limits), batched mutations, resolver-level missing authorization, injection through arguments, CSRF on GET or form-encoded POST queries, and subscriptions without auth.

## Where to look
`/api/`, `/v1/`, `/v2/`, `/graphql`, `/graphiql`, `/swagger`, `/openapi.json`, `/api-docs`, mobile API hosts, JS-discovered routes, Postman collections in public repos, WebSocket endpoints.

## How to confirm
1. Build the endpoint map from docs, JS, proxy history. Note auth type and roles.
2. Replay each request with: no auth, another user's auth, lower role, another tenant, older version path, different HTTP method.
3. Compare responses to find fields the UI never shows (PII, internal flags, tokens).
4. Mass assignment: add `role`, `is_admin`, `verified`, `price`, `owner_id` and check the stored result.
5. GraphQL: try introspection, then field suggestion probing if disabled (clairvoyance). Test each query and mutation as other roles. Test alias batching for login or OTP brute force only against your own account and a small count to show the bypass.
6. Check rate limits on login, OTP, reset, and expensive operations with a small, bounded count.

## Legitimate impact claims
Which data or function is reachable by which principal. For batching, show the limit is bypassed (for example 20 aliases in one request when the limit is 5 requests), not a full brute force.

## False positives
- Introspection enabled on a public, unauthenticated, non-sensitive API is informational unless the schema reveals hidden sensitive operations that are exploitable.
- Verbose errors with no sensitive content.
- Fields returned that are truly public.
- Missing rate limit on endpoints with no security effect.

## Prior art
`node scripts/search-h1.mjs graphql`, `node scripts/search-dataset.mjs links graphql`, `references/data/h1-top-by-weakness/improper-access-control-generic.md`.


## See also
Fail-open defaults (introspection, debug): eferences/vulns/insecure-defaults.md. MCP servers as APIs: eferences/mcp-and-agent-security.md.
