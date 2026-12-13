# Local commands

Run with Node 22 or later. Paths below are relative to this skill folder. Quote paths with spaces. Choose output filenames that do not yet exist.

```text
node scripts/review.cjs check workspace.json
node scripts/review.cjs prepare workspace.json BB-0001 request.json
node scripts/review.cjs inspect request.json
node scripts/review.cjs apply workspace.json BB-0001 decision.json updated.json
node scripts/review.cjs export updated.json BB-0001 bundle.json
node scripts/review.cjs verify bundle.json trusted-public.json
node scripts/review.cjs card trusted-public.json
```

Check returns 1 for a blocked or returned finding. Malformed files, missing signatures and failed checks return 2. A clean check returns 0 even when a packet still needs review. Inspect checks structural integrity. It cannot authenticate who made the request.

Use the separate offline reviewer page from the distribution to create a key pair and sign. Confirm the full public fingerprint directly with the reviewer. Never accept a public card from the bundle itself as the sole basis of trust. Keep workspace copies, internal reasons and notes private. An approved bundle includes the reviewer's signed reasons. Inspect them for confidential material before sharing.
