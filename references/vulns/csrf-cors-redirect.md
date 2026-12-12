# CSRF, CORS, open redirect, clickjacking

## Mechanism you must be able to explain
- **CSRF:** the browser attaches the victim's cookies to a cross-site request, and the server accepts it as intentional. Defenses: unpredictable per-session token tied to the session, `SameSite` cookies (Lax by default in modern browsers; Lax still sends cookies on top-level GET navigations), `Origin`/`Referer` checks, custom headers on JSON APIs. Bugs: token not validated, token not tied to session, validation skipped when the param is absent or the method is changed, `Content-Type` tricks, GET state changes, Lax+POST 2-minute window, subdomain cookie injection.
- **CORS:** the server tells browsers which origins may read responses. Dangerous when `Access-Control-Allow-Origin` reflects an arbitrary `Origin` (or trusts `null`, or a loose regex like `.*example.com`) together with `Access-Control-Allow-Credentials: true`, and the response holds user-specific data. `*` cannot be combined with credentials.
- **Open redirect:** a parameter controls a redirect target. Low on its own, useful in OAuth, SSRF filter bypass, and phishing on a trusted domain.
- **Clickjacking:** the page can be framed (no `X-Frame-Options` / CSP `frame-ancestors`) and a sensitive one-click action exists.

## How to confirm
1. CSRF: build an HTML PoC on a different origin, open it in a browser logged in as your test user, and show the state change. Test token removal, token from another account, method override, content-type change.
2. CORS: send `Origin: https://evil.example` and `Origin: null`, read `Access-Control-Allow-Origin` and `Allow-Credentials`. Then show a PoC page that reads sensitive JSON with `fetch(url, {credentials:'include'})`. Confirm the cookie is sent cross-site given SameSite.
3. Open redirect: show the `Location` header or JS navigation to an external domain, test bypasses only if the filter exists (`//evil`, `\\evil`, `@`, encoded dots).
4. Clickjacking: frame the page in a PoC, show the sensitive action reachable by a click, and the absence of framing protection.

## Legitimate impact claims
CSRF: what action, which accounts. CORS: which data is readable and under what cookie/SameSite conditions. Open redirect and clickjacking: usually low unless chained (state the chain and prove it).

## False positives
- CSRF on endpoints that require a bearer token in a header, or a JSON body with strict `Content-Type` plus CORS preflight blocking.
- CORS reflection on public, unauthenticated data.
- SameSite=Lax cookies and a POST-only action (cross-site POST will not carry the cookie).
- Logout CSRF and clickjacking on static pages are commonly excluded by programs. Check scope.

## Prior art
`node scripts/search-h1.mjs csrf`, `references/data/h1-top-by-weakness/cross-site-request-forgery-csrf.md`, `open-redirect.md`, `ui-redressing-clickjacking.md`.
