# XXE, path traversal / LFI, prototype pollution

## XXE (XML External Entity)
**Mechanism:** an XML parser resolves external entities or DTDs from attacker-supplied XML, so it can read local files (`file://`), make requests (SSRF), or exfiltrate data via OOB DTDs. Entry points: XML/SOAP APIs, SAML, SVG and Office/DOCX/XLSX uploads, RSS, `Content-Type` switching from JSON to XML, XInclude in fields that get embedded.
**Confirm:** send an entity that resolves to a harmless local file (`/etc/hostname`) or an OOB callback. For blind XXE use an external DTD that triggers a DNS/HTTP hit. Show parser name or behavior. Fix is disabling DTDs/external entities.
**False positives:** parser accepts a DOCTYPE but resolves nothing; entity expansion only (billion laughs is DoS, usually excluded).

## Path traversal / LFI / file read
**Mechanism:** a user-controlled path segment reaches a filesystem call without canonicalization and containment checks, so `../` (or encodings, absolute paths, null bytes on old stacks, backslashes on Windows, Zip entries with `../`) escapes the intended directory. LFI in PHP-style includes can lead to code execution via log or session poisoning and wrappers.
**Where:** `file=`, `path=`, `template=`, `download`, `image`, `lang`, archive extraction, static file handlers behind proxies (`/..;/`, double encoding).
**Confirm:** read a harmless, known file (`/etc/hostname`, `win.ini`, the app's own public file by traversing) and show the difference with the normal request. Do not read secrets.
**False positives:** the response is a generic error or the app normalizes the path and returns the default file.

## Prototype pollution
**Mechanism:** unsafe recursive merge or property assignment lets attacker-controlled keys such as `__proto__`, `constructor.prototype` modify `Object.prototype` in JavaScript. Properties then appear on all objects, which can change application logic or reach a gadget that executes code.
- **Server-side (Node.js):** pollution can alter `isAdmin`-style checks, template options, child process options (`shell`, `env`, `NODE_OPTIONS`), leading to privilege issues or RCE through a gadget. Detect safely with a non-destructive property change (for example JSON spaces or a status-code behavior shift) and note libraries and versions.
- **Client-side:** pollution via query string, hash or JSON, escalated to XSS through a script gadget in a library or the app. Use DOM Invader's prototype pollution scanning. Name the gadget and the sink.
**Confirm:** show that the property persists on a fresh object (`({}).polluted`), then the specific gadget effect. Pollution without a gadget is low.
**False positives:** the key is stored as a normal property and never reaches `Object.prototype`; effect limited to your own object.

## Prior art
`node scripts/search-h1.mjs "path traversal"`, `node scripts/search-h1.mjs xxe`, `node scripts/search-dataset.mjs links "prototype pollution"`.
