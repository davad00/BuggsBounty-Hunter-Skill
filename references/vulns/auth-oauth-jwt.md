# Authentication: OAuth, JWT, SAML, 2FA, password reset, ATO

## Mechanism you must be able to explain
Authentication binds a request to an identity. Bugs break that binding.
- **OAuth/OIDC:** missing or unchecked `state` (login CSRF), loose `redirect_uri` matching (token or code to attacker), authorization code reuse, implicit flow token leakage via Referer or open redirect, `response_type`/`response_mode` switching, PKCE not enforced, account linking by unverified email, `client_secret` in mobile apps, JWT `aud`/`iss` not verified.
- **JWT:** `alg: none`, RS256 to HS256 confusion (public key as HMAC secret), weak HS256 secret, unvalidated `kid`/`jku`/`x5u` header injection, missing expiry checks, claims trusted from the client.
- **SAML:** signature wrapping, signature not verified on all assertions, XXE in the parser, comment injection in NameID, audience and recipient not checked.
- **2FA/MFA:** code not bound to the session, no attempt limits, response manipulation, step skipping (call post-2FA endpoint directly), backup codes weakness, remember-me tokens.
- **Password reset:** predictable or reusable tokens, token in Referer, host header poisoning of the reset link, token not invalidated, email parameter pollution (two emails), user enumeration.
- **Session:** fixation, no rotation on login, long-lived tokens after logout or password change, cookie scope too wide.

## Where to look
Login, signup, SSO callbacks, `/oauth/authorize`, `/token`, `/.well-known/openid-configuration`, password reset and email-change flows, invitation links, magic links, API keys, mobile app auth, "login with X" account merge.

## How to confirm
1. Map the whole flow in the proxy with two of your own accounts.
2. Test each trust decision: change one value at a time (state, redirect_uri, token, `sub`, `email`, `aud`, algorithm) and observe the server's response.
3. For JWT: decode the token, state which claims drive authorization, show an altered token accepted by an authorization-sensitive endpoint. Use jwt_tool or JWT Editor.
4. For reset flows: request a reset for your own account, inspect token entropy and lifetime, test reuse and the host header. Do not attack real users.
5. For account takeover claims: show attacker account A gaining control of victim account B (both yours) end to end.

## Escalate and chain
Open redirect on an allowed domain plus OAuth to steal a code. XSS to steal tokens from storage. Unverified-email linking to take over accounts. Weak reset token to ATO.

## Legitimate impact claims
Which accounts (any user, users with a certain provider, users who click a link), what is obtained (session, token, persistent access), and preconditions.

## False positives
- A token that is "predictable" only because you generated several in a row from one account and they look similar. Measure entropy properly.
- Missing `state` when another CSRF defense exists (PKCE, nonce, SameSite) and the flow is not exploitable.
- `alg: none` is rejected but the error message is verbose.
- Rate limiting absence on a flow with sufficiently large code space and short lifetime (calculate).

## Prior art

`node scripts/search-h1.mjs oauth`, `references/data/h1-top-by-weakness/improper-authentication-generic.md`.

