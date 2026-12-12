# Firebase and other backend-as-a-service misconfigurations

Adapted from the Trail of Bits `firebase-apk-scanner` skill (vendored; `scanner.sh` is an active scanner that sends real requests and creates test entries, so run it only on in-scope apps). Mobile and web apps ship their backend configuration to the client. The bug is almost never the key; it is the **rules** behind it.

## Mechanism

A Firebase API key and project ID identify a project. They are not secrets. Access is decided by security rules (Realtime Database, Firestore, Storage) and by the sign-in methods enabled in Authentication. A client can call the REST APIs directly, bypassing the app's UI. If rules say `auth != null` and anonymous sign-in or open email signup is on, then anyone can become "authenticated".

## Where to find the config

```
google-services.json                 client[].api_key[].current_key, project_info
res/values/strings.xml               google_api_key, firebase_database_url, google_app_id
assets/*.json, JS bundles            apiKey, authDomain, projectId, storageBucket
Smali / DEX strings                  "AIza" + 35 chars  (AIza[A-Za-z0-9_-]{35})
iOS GoogleService-Info.plist         API_KEY, DATABASE_URL, STORAGE_BUCKET
```

Apps may use more than one Firebase project. Test every configuration found.

## Checks (read-only first; stop at the minimum proof)

| # | Issue | Test | Severity guide |
|---|---|---|---|
| 1 | Open email/password signup | `POST identitytoolkit.googleapis.com/v1/accounts:signUp?key=KEY` with a new email you own. `ADMIN_ONLY_OPERATION` means closed. | Critical for invite-only or private apps |
| 2 | Anonymous auth enabled | Same endpoint with `{"returnSecureToken":true}` | High: passes `auth != null` rules |
| 3 | Email enumeration | `accounts:createAuthUri` or reset-password behavior differences | Medium |
| 4 | Realtime DB unauthenticated read | `GET https://PROJECT.firebaseio.com/.json?shallow=true` first | Critical if data is sensitive |
| 5 | Realtime DB unauthenticated write | Write one harmless marker under a unique path you create, then delete it. Only if rules permit and the program allows write tests | Critical |
| 6 | Firestore open document access | `GET firestore.googleapis.com/v1/projects/PROJECT/databases/(default)/documents/COLLECTION` | Critical if sensitive |
| 7 | Storage bucket listing | `GET firebasestorage.googleapis.com/v0/b/BUCKET/o` | High |
| 8 | Storage unauthenticated upload | Upload one benign file with a unique name, then remove it, only if allowed | Critical |
| 9 | Cloud Functions without auth | Call HTTP functions in each region (`us-central1`, `europe-west1`, `asia-east1`, ...). Enumerate names from the app, not blindly | Medium to High |
| 10 | Remote Config exposure | `GET firebaseremoteconfig.googleapis.com/v1/projects/PROJECT/remoteConfig` with the key | Medium (high if it holds secrets) |
| 11 | Rule logic mistakes | See below | Varies |
| 12 | Key misuse | Is the key restricted to the app's SHA-1 or bundle ID? Is a server key shipped? | Varies |

Retry step 4 to 8 with an anonymous token when anonymous auth works. Then the rules `auth != null` are the real test.

## Rule mistakes that look safe

- `request.resource.data.isAdmin == false` on write: the attacker sets false, then updates to true later. Validate transitions, not initial values.
- No field validation on create: the client adds `role`, `isAdmin`, `ownerId` of someone else.
- `match /{document=**}` with `read: if request.auth != null`: any signed-in user reads everything.
- Time rules using client-controllable values.
- Authorization derived from a document the user can write.
- `ownerId` is taken from the document, not from `request.auth.uid`.

## Proof standard

- Read exactly one record to prove access, redact PII, and state the collection and the count if the API reveals it. Do not enumerate or download datasets.
- For write tests, use unique marker data and remove it. If you cannot undo it, do not do it. Check the program rules first.
- Public data by design (a public blog collection) is not a vulnerability. Say how you know the data is sensitive.
- Brocard 5: a Firebase API key alone is documented as non-secret. Do not report key presence by itself.
- State coverage: the scanner and manual commands do not cover every region, and a "no Firebase config" result may mean the app uses Firebase in obfuscated form or not at all. Failed or untested APKs are not "clean".

## Report content

Project ID (redacted if the program asks), the exact request and response, the rule or setting at fault, what an attacker can read or write, and the minimal fix (closed signup, remove anonymous auth where unneeded, rules that check `request.auth.uid` against the owner and validate fields, restricted API key).

## Related BaaS and cloud services

The same method applies to Supabase (row-level security, `anon` key, `service_role` key in clients), AWS Cognito identity pools (unauthenticated roles), Google Cloud Storage and S3 buckets, Algolia/Elastic search keys (admin vs search-only), and Parse. Find the shipped credential, work out what it is allowed to do, and prove the smallest unauthorized action. See `cloud-secrets-takeover.md` for secrets handling.
