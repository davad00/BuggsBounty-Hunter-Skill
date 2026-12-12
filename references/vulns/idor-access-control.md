# IDOR and broken access control

## Mechanism you must be able to explain
The server accepts a reference to an object or function (ID, UUID, filename, email, tenant ID, role flag) from the client and does not check that the authenticated principal is allowed to act on it. Variants: BOLA (object-level, user A reads B's object), BFLA (function-level, a low role calls an admin function), horizontal vs vertical escalation, mass assignment (client sets fields like `role`, `isAdmin`, `owner_id`), and missing checks on secondary paths (export, PDF, websocket, GraphQL, mobile API, older API version).

## Where to look
Every request with an identifier: path segments, query, JSON body, headers (`X-Org-Id`), cookies, GraphQL variables, multipart fields. Also bulk endpoints (`/export`, `/batch`), file download URLs, invitation and share links, webhooks, notification settings, billing, audit logs, admin routes the UI hides.

## How to confirm
1. Create two accounts of the same role (A, B) and, if possible, one of a higher role (C) and one in another tenant (D).
2. As B, create an object and record its ID.
3. As A, replay the same request (read, update, delete) with B's ID. Compare with A's request on A's own object (the control).
4. Test all methods (GET, PUT, PATCH, DELETE, POST) and all API versions. A check on GET often is missing on PATCH.
5. Test function-level: call the admin endpoint with a low-privilege token. Use Autorize or AuthMatrix to replay all traffic with another session.
6. For unpredictable IDs (UUIDs), find where they leak (other endpoints, emails, logs, shared links, search results, public pages). A guessable ID is not required if the ID is exposed.
7. Mass assignment: add privileged fields to create/update requests, then check effect on a fresh GET.

## Escalate and chain
- Read to write: if you can read a reset token, API key, or invitation link, escalate to account takeover.
- Cross-tenant data access is usually higher severity than same-tenant.
- IDOR on password/email change, payment methods, or admin creation.
- Combine with mass assignment for role change.

## Legitimate impact claims
Name the data or action reachable and the number of affected users in principle (all IDs sequential? only those you can obtain?). Demonstrate with your own two accounts. Do not enumerate real users to prove scale; show that the ID space is guessable or leaked.

## False positives
- The "other" object is public by design.
- The server returns 200 with an empty or filtered body. Compare bodies.
- IDs in your own session map to your data and the request just echoes your input.
- Soft authorization: the UI hides it but the API correctly refuses.
- Rate-limited enumeration alone is not an IDOR.

## Prior art
`node scripts/search-h1.mjs idor`, `references/data/h1-top-by-weakness/insecure-direct-object-reference-idor.md`, `improper-access-control-generic.md`, `privilege-escalation.md`.
