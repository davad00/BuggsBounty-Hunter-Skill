# Request smuggling, cache poisoning, host header

## Mechanism you must be able to explain
- **Request smuggling / desync:** a front-end (CDN, load balancer, reverse proxy) and a back-end disagree about where one request ends. Classic: CL.TE (front uses `Content-Length`, back uses `Transfer-Encoding: chunked`), TE.CL, TE.TE (obfuscated TE header ignored by one side), and HTTP/2 downgrade variants (H2.CL, H2.TE, header and pseudo-header injection via CRLF). The leftover bytes become the prefix of the next request on the shared back-end connection, which can hit another user.
- **Web cache poisoning:** a response influenced by an unkeyed input (a header such as `X-Forwarded-Host`, a cookie, a parameter) is stored and served to others whose cache key matches.
- **Web cache deception:** a path tricks the cache into storing a user-specific page as static (`/account/x.css`), which the attacker then fetches.
- **Host header attacks:** the app trusts `Host`/`X-Forwarded-Host` to build links (password reset poisoning), route requests (SSRF/routing), or choose tenants.

## How to confirm safely
1. Smuggling: use differential timeouts or the Burp HTTP Request Smuggler probes that target only your own connection. Show a differential response (your request gets the response intended for a smuggled prefix). Do not poison other users' requests. Many programs forbid or require coordination for desync testing on production; read the policy first.
2. Poisoning: use a unique cache buster in the query string for every test so only you see the poisoned entry. Show the unkeyed input, the cache headers (`Age`, `X-Cache`, `Cache-Control`, `Vary`), and that a clean request with the same key gets the poisoned response.
3. Deception: with two accounts, show account B's private page cached and fetchable unauthenticated at a crafted path.
4. Host header: show the reset email or response containing your host, and that the victim flow uses it.

## Legitimate impact claims
Smuggling: which two components disagree, and what a real attacker could do (steal requests, bypass front-end controls, poison a response) shown on your own session. Cache issues: who receives the poisoned response and what the content can do (XSS in the victim origin, redirect). Demonstrate with a cache buster, not on shared keys.

## False positives
- Timing differences from slow origins.
- Reflection of `X-Forwarded-Host` in a response that is never cached.
- Cache hits from CDN edge differences between locations.
- Host header reflection without an exploitable consumer.

## Prior art
`node scripts/search-h1.mjs smuggling`, `node scripts/search-dataset.mjs links cache`. Foundational reading: PortSwigger research on HTTP desync and web cache poisoning.
