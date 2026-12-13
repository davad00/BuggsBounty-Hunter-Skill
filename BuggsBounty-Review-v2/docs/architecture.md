# Architecture

The desk opens as a static local page. All untrusted values render as text. No server, external assets or telemetry. The operator opens and saves JSON files. The browser holds unsaved work in memory. The optional command line reads the same formats. It never follows paths inside records.

    Project policy + current finding + text exhibits
                  | scope, citation, privacy and duplicate checks
                  v
    Review packet with generated report and SHA-256 digest
                  | independent review of every claim
                  v
    Signed decision -> local verified bundle
                  |
    Revisions, rejected reasons and follow-up notes stay in the workspace

A private reviewer key stays with the reviewer. PBKDF2 and AES-GCM protect its file. An ECDSA P-256 signature covers the packet digest, decision time and per-claim outcomes. A fingerprint comparison with a separately obtained public card anchors trust. A key bundled with a document alone cannot establish identity. The author can edit a workspace outside the application. It is not an append-only audit service. Recheck distributed bundles against the independent public card and confirm the destination separately.

The core accepts only a fixed JSON shape and generates the report from the records. It hashes canonical, sorted-key JSON encoded as UTF-8, including every exhibit, program, asset, recipient, revision and reviewer. Mutable notes stay separate. An entry can advance only through local checks and a matching review. Neither a saved note nor a claimed production label establishes what happened. Attribution and semantic truth require independent judgment.

The local command line and browser use the same core. A separate optional reviewer skill works from the evidence and provides advice only. It has no role in signing. The pages prohibit outgoing connections via content security policy. There is no network or spend feature. This does not restrict other tools on the host, other agents or the browser itself.
