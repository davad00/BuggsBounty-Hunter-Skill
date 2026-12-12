# Mobile (Android and iOS)

## Mechanism you must be able to explain
A mobile app is a client that ships code, secrets and local storage to an attacker-controlled device. Real bugs are those where an attacker can harm another user or the backend, not just where the app lacks hardening.
- Backend flaws reached via the app API (most bounty-valid findings): BOLA, auth weaknesses, hidden endpoints.
- Insecure local storage of tokens or PII on a non-rooted device reachable by another app or a backup.
- Exported components (Android activities, services, receivers, providers) that act on untrusted intents; deep link and custom URL scheme handling that lets a web page or other app trigger sensitive actions or load attacker URLs in a WebView.
- WebView issues: JavaScript enabled with `addJavascriptInterface`, file access, loading untrusted URLs, missing origin checks.
- Hardcoded secrets in the binary, weak crypto, disabled TLS validation, cleartext traffic.
- Insecure IPC, pasteboard leaks, logging of sensitive data.

## How to work
1. Get the exact app version. Static: decompile with jadx/apktool (Android) and inspect the manifest for `exported`, intent filters, `allowBackup`, `debuggable`, `usesCleartextTraffic`, network security config.
2. Dynamic: run on an emulator or test device, proxy traffic with Burp or mitmproxy, bypass certificate pinning with Frida/objection when needed to analyze the API.
3. Search for secrets and endpoints in strings and resources. Verify any key minimally (see `cloud-secrets-takeover.md`).
4. Test deep links and exported components with `adb shell am start` and crafted intents. Show a realistic attacker path (a web page link, a malicious app on the same device).
5. Test backend authorization with the API requests you captured (see `api-graphql.md`).
6. iOS: inspect URL schemes, universal links, Keychain usage, ATS exceptions, and runtime behavior with Frida on a test device.

## Legitimate impact claims
Preconditions matter: rooted device, physical access and debug builds are usually out of scope. Describe who the attacker is (remote web page, malicious app, network) and what they obtain from a clean install.

## False positives
- Findings that require a rooted or jailbroken device or a debuggable build.
- Hardcoded values that are public identifiers.
- Missing pinning or root detection alone (often excluded).
- `exported=true` components that do nothing sensitive.

## Prior art
`node scripts/search-dataset.mjs tools android`, `node scripts/search-dataset.mjs links mobile`, `node scripts/search-h1.mjs android`.


## See also
Firebase and other backend-as-a-service checks for apps that ship a Firebase config: eferences/vulns/firebase-baas.md. Diffing app versions: eferences/differential-review.md.
