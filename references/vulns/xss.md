# XSS (Cross-Site Scripting)

## Mechanism you must be able to explain
Attacker-controlled data is placed in a page and the browser parses it as script in the victim's origin. Three variants: reflected (payload in request, returned in the same response), stored (persisted, rendered later to other users), DOM-based (client JS moves a source such as `location.hash`, `document.referrer`, `postMessage` data into a sink such as `innerHTML`, `document.write`, `eval`, `setTimeout(string)`, `location=`). The exploit depends on the output context: HTML body, attribute value (quoted or not), JavaScript string, URL (`javascript:` in `href`), CSS, template literal, or JSON in `<script>`.

## Where to look
Search and error pages, redirect and `next`/`return` parameters, profile fields, display names, filenames, comments, rich-text editors, markdown renderers, email templates rendered in web UIs, PDF/HTML exports, SVG and HTML uploads served from the same origin, `postMessage` handlers, JS frameworks using `dangerouslySetInnerHTML`, `v-html`, `[innerHTML]`, jQuery `$()`/`.html()` with user data, JSONP callbacks, and `Content-Type` sniffing on uploads.

## How to confirm
1. Find the context: view source and the live DOM, not only the response body.
2. Send a unique marker (`zq7x"'<>`) and see what is encoded.
3. Build the minimal payload for that context (for example `"><svg onload=alert(document.domain)>`, `' onfocus=alert(1) autofocus x='`, `</script><script>...`, `javascript:` URL).
4. Run it in a real browser and capture `document.domain`, not a bare `alert(1)`, as proof the script runs on the in-scope origin.
5. Test with a second account for stored XSS to show it fires for another user.
6. For DOM XSS, identify the exact source and sink in the JS (DOM Invader helps). Include file and line.

## Bypass notes (understand why each works)
- Filters that block `<script>` often miss event handlers, SVG/MathML, or `<img onerror>`.
- Encoding differences between the filter and the browser (HTML entities in attributes decode before JS runs, double decoding, mutation XSS from sanitizer/parser disagreement).
- CSP bypass needs a specific weakness: `unsafe-inline`, wildcard or user-controlled script hosts, JSONP endpoints on allowed domains, `base-uri` missing (base tag injection), dangling markup, script gadgets in allowed libraries, nonce reuse. Read the CSP and name the weakness.
- WAF bypass is request-specific; do not assume a payload from a list works.

## Escalate and chain
- Session theft is blocked by `HttpOnly`; check which cookies lack it and what actions the script can perform instead (change email, read private API data, CSRF-token-protected actions via fetch).
- Self-XSS plus login CSRF, or self-XSS plus cache/ redirect gadget, can become exploitable. Prove the chain.
- Account takeover via XSS: show a state change (email, password reset trigger) on your own victim account.
- XSS in an admin-facing context (blind XSS) is high impact. Use a self-hosted callback and show the context that fired.

## Legitimate impact claims
Execution in the victim's origin with the victim's session. Specify what the script could read or do, shown on a test account.

## False positives and low-value
- Reflection in a non-HTML response (`application/json`, `text/plain`) without sniffing.
- Reflection encoded in the context that matters.
- Self-XSS with no delivery path.
- Payload fires only in your own DevTools or with browser protections disabled.
- XSS on sandboxed domains with no sensitive cookies or APIs (explain what the origin holds before rating it).

## Prior art
`node scripts/search-h1.mjs xss --min-bounty 1000` and `references/data/h1-top-by-weakness/cross-site-scripting-xss-*.md`. Link lists: `node scripts/search-dataset.mjs links xss`.
