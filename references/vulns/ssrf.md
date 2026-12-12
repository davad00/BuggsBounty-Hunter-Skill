# SSRF (Server-Side Request Forgery)

## Mechanism you must be able to explain
The server fetches a URL or connects to a host chosen by the attacker. The impact depends on what the server can reach that the attacker cannot: internal services, cloud metadata, localhost admin ports, other tenants. An SSRF that only fetches external URLs, or that is fully blind and reaches nothing, differs from one that reads internal responses. State which one you have.

## Where to look
Webhooks, URL imports, "fetch from URL" for images/avatars/files, link previews and unfurlers, PDF/HTML-to-PDF renderers, screenshot services, RSS/feed readers, OAuth and OpenID discovery (`jwks_uri`, `request_uri`), SSO metadata URLs, SVG/XML processing (XXE to SSRF), Git or package imports, proxy-like endpoints (`/proxy?url=`), headers like `Host`, `X-Forwarded-Host` used for server-side requests, image processing (ImageMagick delegates), PDF generators (wkhtmltopdf, headless Chrome with attacker HTML).

## How to confirm
1. Use an OOB host (Collaborator or interactsh). Submit the URL and look for a DNS and HTTP hit. Record source IP, user agent, headers.
2. Determine what you control: scheme, host, port, path, headers, method, body. Can you follow redirects?
3. Test reach in small steps: `127.0.0.1`, `localhost`, internal hostnames, `169.254.169.254` (AWS IMDS), `metadata.google.internal`, `169.254.169.254/metadata/instance` (Azure, needs `Metadata: true`), Kubernetes API, internal admin panels.
4. Check whether the response is returned (full read), reflected partially (status/length/errors), or blind (OOB or timing only).
5. Bypass filters only after you understand the filter: allowlist vs denylist, DNS resolution at check vs use (rebinding), redirects to internal addresses, alternate IP encodings (decimal, octal, IPv6, `0`), URL parser differences (`@`, `#`, `\`), open redirect on an allowed host.

## Cloud metadata notes
- AWS IMDSv1 returns credentials on a plain GET to `/latest/meta-data/iam/security-credentials/<role>`. IMDSv2 needs a PUT for a token with a header, which blind GET SSRF cannot do.
- GCP requires `Metadata-Flavor: Google`. Azure requires `Metadata: true`.
- Proving metadata reach: fetch a harmless path (instance ID or hostname). Do not retrieve or use credentials beyond showing the response shape, and never use them.

## Escalate and chain
Internal service access (Redis, Elasticsearch, admin consoles, Jenkins), file read via `file://`, protocol smuggling via `gopher://` where supported, credential theft from metadata, pivot to RCE through internal service bugs. Prove each link if you claim it.

## Legitimate impact claims
Reach (what internal address responded), read vs blind, and data class retrieved. External-only fetch is low unless it leaks the server's IP or headers you can show matter.

## False positives
- The request is made by your own browser or a client-side fetch.
- The OOB hit comes from a link-preview service, email scanner, or CDN, not the target's backend. Check the user agent and IP ownership.
- Allowed external fetch with no internal reach and no sensitive headers.

## Prior art
`node scripts/search-h1.mjs ssrf --min-bounty 2000`, `references/data/h1-top-by-weakness/server-side-request-forgery-ssrf.md`.
