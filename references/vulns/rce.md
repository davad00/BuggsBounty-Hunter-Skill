# RCE: command injection, SSTI, deserialization, file upload

## Mechanism you must be able to explain
Attacker input reaches an interpreter that executes it. Command injection: input concatenated into a shell command (`;`, `&&`, `|`, backticks, `$()`, newline, argument injection like `--output=`). SSTI: input evaluated by a template engine (Jinja2, Twig, Freemarker, Velocity, Thymeleaf, ERB, Handlebars) instead of passed as data. Deserialization: untrusted bytes rebuilt into objects whose magic methods or gadget chains run code (Java `ObjectInputStream`, PHP `unserialize`, Python `pickle`, .NET `BinaryFormatter`, YAML loaders, Node `node-serialize`). File upload: attacker file executed or parsed by the server (web shell in executable path, ImageMagick/Ghostscript delegates, ZIP slip, polyglots, `.htaccess`/`web.config` overrides). Also: known-CVE exploitation in exposed software, expression-language injection (Spring, OGNL), unsafe `eval`, and CI/build pipeline injection.

## Where to look
Features that call system tools (ping, DNS lookup, image/PDF conversion, archive extraction, git operations, backups), email and PDF templates with user text, "custom message" and notification templates, serialized cookies and ViewState, Java/PHP/Python endpoints that accept opaque blobs, upload endpoints and the path where files are served, admin plugin/theme upload, outdated frameworks and appliances.

## How to confirm (harmless proof only)
1. Prefer OOB or time: `sleep 5`, DNS/HTTP callback to your OOB host, `id`, `hostname`. Avoid reading sensitive files or writing outside a unique marker.
2. SSTI: send engine-neutral probes like `{{7*7}}`, `${7*7}`, `<%= 7*7 %>`, `#{7*7}`, and a polyglot to identify the engine, then use an engine-appropriate harmless expression. A `49` in the response is proof of evaluation, not of RCE; show how you reach code execution or limit the claim.
3. Deserialization: use ysoserial/PHPGGC style DNS callback gadgets first. Identify library versions.
4. Upload: confirm where the file lands, whether it is served and executed. Upload a benign marker script (`echo` a unique string) to your own path.
5. Capture the sink: for white-box or leaked source, name the function (`os.system`, `Runtime.exec`, `render_template_string`).

## Escalate and chain
Cloud credentials from the host (describe, do not use), lateral movement is out of scope for bounty and should not be performed. Stop at proof.

## Legitimate impact claims
Execution context (user, container vs host, network position), authentication required, and what the demonstrated command proves. Do not claim "full compromise" without showing the privilege you obtained.

## False positives
- `49` from client-side templates (Angular/Vue) is client-side injection, a different class.
- Sandboxed or restricted evaluators that block dangerous calls.
- OOB hits from scanners or logging systems that merely resolve the hostname in your input.
- Timing differences from slow endpoints.

## Prior art
`node scripts/search-h1.mjs "remote code"`, `references/data/h1-top-by-weakness/code-injection.md`, `command-injection-generic.md`, `deserialization-of-untrusted-data.md` (if present), `references/data/writeup-links.md` RCE section.


## See also
RCE through CI agents and eval of model output: eferences/vulns/ci-agentic-actions.md. Command injection in MCP tools: eferences/mcp-and-agent-security.md.
