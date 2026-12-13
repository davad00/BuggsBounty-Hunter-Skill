# Third-party notices

## Redistributed (unmodified)

| Path | Source | License |
|---|---|---|
| `vendor/trailofbits-skills/` | https://github.com/trailofbits/skills at `c8b882174a4a67ef0ff56ea9eb1f02fd62e764e5` | CC BY-SA 4.0 (`vendor/trailofbits-skills/LICENSE`). Made by Trail of Bits. Selected plugins copied without changes. |
| `vendor/openai-security-threat-model/` | https://github.com/openai/skills (`skills/.curated/security-threat-model`) at `49f948faa9258a0c61caceaf225e179651397431` | Apache-2.0 (`vendor/openai-security-threat-model/LICENSE.txt`) |

## Adapted

`scripts/lib/first/cvss40.mjs` combines the [FIRST CVSS v4.0 calculator](https://github.com/FIRSTdotorg/cvss-v4-calculator/tree/c5b0d409ae9f57c44264c6ce5f27d89298e1d32a) tables and scoring functions with local variable declarations and ES module exports. Copyright 2023 FIRST.ORG, Inc., Red Hat, and contributors. BSD-2-Clause; full terms in `scripts/lib/first/LICENSE`. `scripts/rebuild/vendor-first.mjs` checks the pinned Git blob IDs before generating the module.

Files in `references/` listed below summarize and adapt ideas from the sources named in each file's first paragraph. They are written in new words and are not copies.
`trailofbits-philosophy.md`, `threat-model.md`, `triage-brocards.md`, `false-positive-verification.md`, `variant-analysis.md`, `fix-verification-and-patching.md`, `differential-review.md`, `mcp-and-agent-security.md`, `cvss-v4.md`, `vulns/ci-agentic-actions.md`, `vulns/firebase-baas.md`, `vulns/insecure-defaults.md`.
Sources: Trail of Bits blog and skills, trailofbits.com/mcp, OpenAI `security-threat-model`, and William Woodruff's brocards (https://vulnbrocards.com/).

## Not redistributed (downloaded by the user)

The optional text advisor uses [cross-encoder/nli-deberta-v3-base](https://huggingface.co/cross-encoder/nli-deberta-v3-base/tree/6c749ce3425cd33b46d187e45b92bbf96ee12ec7) (Apache-2.0) with a pinned ONNX file and tokenizer. `scripts/setup-semantic.mjs` sets up a separate local environment. The model and Python libraries are not bundled.

`node scripts/setup-data.mjs` downloads these onto your machine. They are not part of this repository.

- https://github.com/reddelexc/hackerone-reports (`data.csv`), disclosed HackerOne report metadata. No license is declared upstream.
- https://huggingface.co/datasets/0xn0cta/bugbounty-hunter-v1, a scraped dataset whose text comes from third-party web pages. Use the derived link lists as pointers to the original authors' work.

## Trademarks

HackerOne, Trail of Bits, OpenAI, Firebase and other names belong to their owners. This project is independent and not affiliated with them.
