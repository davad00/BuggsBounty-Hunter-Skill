# Tools library

Curated by task. Use only against in-scope targets and within program rate limits. A fuller, auto-extracted list (467 repos with descriptions) is in `data/tools-from-dataset.md`; search it with `node scripts/search-dataset.mjs tools "<keyword>"`. Verify each project's maintenance status and license before relying on it.

## Discovery and hypothesis generation

Use the offline catalog before selecting any active tool. The [1,250-item catalog](attack-vectors.md) maps 250 mechanisms onto five context surfaces per family, and the [discovery guide](attack-vector-discovery.md) turns features and trust boundaries into controlled hypotheses.

```sh
node scripts/vectors.mjs families
node scripts/vectors.mjs search "redirect loop"
node scripts/vectors.mjs plan --scope "local lab policy" --environment local --features object-ids,graphql
```

Check a written answer's structure with `node scripts/check-response.mjs` (see [response format](response-format.md)). The planner never sends traffic. Record scope and reachability before an active tool, and treat every result as a lead until a control and evidence confirm it. For new techniques, use the differential, anomaly, metamorphic and gadget loops in the discovery guide.

## Proxy and manual testing
| Tool | Use |
|---|---|
| Burp Suite (Community/Pro) | Intercept, Repeater, Intruder, Collaborator (OOB), extensions |
| OWASP ZAP | Free proxy and scanner, scripting |
| Caido | Lightweight proxy with replay and automation |
| mitmproxy | Scriptable proxy, good for mobile traffic |
| curl, httpie, xh | Clean-room reproduction of requests |

Burp extensions worth knowing: Autorize and AuthMatrix (access control diffing), Param Miner (hidden params, cache poisoning), HTTP Request Smuggler, Turbo Intruder (race conditions, single-packet attack), JWT Editor, Logger++, Hackvertor, InQL (GraphQL), Backslash Powered Scanner, Collaborator Everywhere.

## Recon: assets
| Tool | Use |
|---|---|
| subfinder, amass, assetfinder, findomain | Passive subdomain enumeration |
| dnsx, puredns, massdns, shuffledns | Resolution and brute force |
| alterx, altdns, dnsgen | Permutation wordlists |
| httpx | Probe live hosts, tech, titles, status |
| naabu, nmap, rustscan | Port scan (only if allowed) |
| tlsx, crt.sh | Certificates and names |
| shodan, censys, fofa | Internet-wide search |
| gau, waybackurls, katana, hakrawler | Historical and crawled URLs |
| github-subdomains, trufflehog, gitleaks | Repo and secret recon |

## Recon: content and parameters
| Tool | Use |
|---|---|
| ffuf, feroxbuster, dirsearch | Content discovery |
| arjun, paramspider, x8 | Hidden parameters |
| kiterunner | API route discovery |
| SecLists, assetnote wordlists | Wordlists |
| LinkFinder, JSluice, xnLinkFinder, jsluice | Endpoints and secrets from JS |
| sourcemapper, unwebpack-sourcemap | Rebuild source from maps |
| gf, qsreplace, unfurl, anew | Pipeline glue |

## Vulnerability testing
| Class | Tools |
|---|---|
| XSS | Burp, dalfox, XSStrike, DOM Invader, XSS Hunter-style blind payload hosts (self-hosted) |
| SQLi | sqlmap (on confirmed injection points, low risk and level first), ghauri |
| SSRF | Collaborator, interactsh, SSRFmap, Gopherus (understand before using) |
| SSTI | tplmap, SSTImap |
| Command injection | commix, manual with OOB |
| Smuggling | Burp HTTP Request Smuggler, smuggler.py, h2cSmuggler |
| Open redirect/CORS | Corsy, manual |
| JWT | jwt_tool, JWT Editor |
| GraphQL | InQL, graphql-cop, clairvoyance, graphw00f |
| Templates/known CVEs | nuclei (verify every hit by hand) |
| Subdomain takeover | subzy, nuclei takeovers, can-i-take-over-xyz |
| S3/cloud | cloud_enum, S3Scanner, awscli (read-only), ScoutSuite, Prowler (own accounts only) |
| Secrets | trufflehog, gitleaks, keyhacks (verify without misuse) |

## Mobile
| Tool | Use |
|---|---|
| jadx, apktool | Decompile Android |
| MobSF | Static and dynamic analysis |
| Frida, objection | Runtime hooks, pinning bypass |
| adb, drozer | Device interaction, exported components |
| Ghidra, Hopper, otool | Native/iOS binaries |
| Corellium, Android Studio emulator | Test devices |

## Out-of-band and infrastructure
| Tool | Use |
|---|---|
| interactsh (ProjectDiscovery) | OOB callbacks, DNS/HTTP |
| Burp Collaborator | OOB callbacks |
| ngrok, cloudflared, your VPS | Hosting PoCs |
| Docker, VMs | Isolated test labs |

## Practice and learning
PortSwigger Web Security Academy, PentesterLab, HackTheBox, OWASP Juice Shop, DVWA, WebGoat, crAPI, DVGA (GraphQL), Damn Vulnerable iOS/Android apps, CTFtime writeups.

## Reading list (references worth knowing exist)
HackTricks, PayloadsAllTheThings, OWASP WSTG, PortSwigger research (HTTP desync, web cache poisoning), Orange Tsai research, Pentester Land writeup list, HackerOne Hacktivity, Intigriti and Bugcrowd blogs.

## Tool discipline
- Scanners find candidates. They do not produce findings.
- Tune rate and concurrency to the program's limits. Add the requested identifying header if the program requires one.
- Read what the tool sends before pointing it at production.
- Record exact versions and flags in your notes so results are reproducible.


## Trail of Bits and OpenAI tooling (added)
Verify license and maintenance before relying on a tool. Repos are under https://github.com/trailofbits unless noted.
| Tool | Use |
|---|---|
| skills marketplace (`trailofbits/skills`) | Install in Claude Code: `/plugin marketplace add trailofbits/skills`. In Codex: `codex plugin marketplace add trailofbits/skills`, then `codex plugin add <name>@trailofbits`. Vendored subset in `vendor/`, index in `vendor/README.md`. |
| `patching-bugs`, `regression-hunt`, `review-walkthrough` | Reproduce, prove, regression-check and walk through a fix (`references/fix-verification-and-patching.md`) |
| `security-threat-model` (OpenAI, `openai/skills`, `.curated`) | Repo-grounded threat model (`references/threat-model.md`). The patching post calls it `$threat-model`. |
| `semgrep-rules`, `codeql-queries` | Trail of Bits rule sets for Semgrep and CodeQL |
| `semgrep-rule-creator`, `static-analysis` (skills) | Write rules from a confirmed bug, run Semgrep/CodeQL, parse SARIF |
| `trailmark` | Code graph, taint analysis and diagrams for source review |
| `testing-handbook` (appsec.guide) | Fuzzers, sanitizers, static analysis how-tos |
| `twa` (tiny web auditor) | Small web audit helper with strong opinions about checks |
| `fickling` | Analyze and detect malicious Python pickles (deserialization findings) |
| `graphtage` | Semantic diff for JSON, XML, YAML (compare API responses and configs) |
| `it-depends`, `vendetect` | Dependency graph/SBOM, find copy-pasted or vendored code between repos (variant hunting across forks) |
| `polytracker`, `polyfile` | Taint tracking for binaries, file format parsing and identification |
| `anamorpher` | Image-scaling prompt-injection test images (LLM features, authorized only) |
| `mcp-context-protector` | Wrapper for MCP servers: trust-on-first-use pinning, ANSI sanitization, guardrails (`references/mcp-and-agent-security.md`) |
| `coop`, devcontainers | Isolated VM for running coding agents against untrusted code |
| `burpsuite-project-parser` (skill) | Search large Burp project files |
| `firebase-apk-scanner` (skill) | Firebase checks for Android apps (`references/vulns/firebase-baas.md`) |
| `osquery-extensions` | Endpoint telemetry tables for osquery. Defensive: use on your own test machines to observe what a mobile or desktop target changes on a host. Not an attack tool. |
| `claude-code-config`, `codex-config`, `skills-curated` | Sensible agent defaults and a vetted skills marketplace |
| `agentcov` | See which lines an agent read (coverage of AI review) |
Prefer a written reason for each tool run in your notes (what hypothesis it tests).
