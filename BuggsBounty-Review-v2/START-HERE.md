# BuggsBounty Review v2.0.0

Extract the whole ZIP and open **index.html** in a recent version of Chrome or Edge. The desk works offline. No installation, server, subscription or API key is required. The opening project contains six fictional examples. Try filtering for **Blocked**, then open **History** on a returned case.

This is an independent implementation of the evidence review workflow inspired by [BuggsBounty-Hunter-Skill](https://github.com/davad00/BuggsBounty-Hunter-Skill/tree/deccb76c54d03827be0f5aa83bd31b37b776144a). It does not include upstream scanners, testing playbooks, datasets or vendor integrations. It uses its own v2 format. Existing v1 folders are not imported automatically.

When using the **full repository**, the [schema 3 bridge](../references/submission.md) can project a frozen finding into this desk's workspace and packet formats. Import a signed decision back through the root `scripts/review.mjs` command. The standalone desk still works independently.

## Your first project

1. Choose **New workspace**. Enter the project, author, recipient team, permitted components and evidence environments. Use a separate file for each project. You can pin a reviewer later.
2. Choose **New finding**. Add a specific claim, a redacted text exhibit, its source environment and an exact passage supporting the claim. Describe the limits. Use **Add claim and exhibit** for additional observations.
3. Choose **Save finding** and read the checks. **Save** in the top bar downloads the entire private workspace. Confirm the file was saved before leaving. Use **Open** to resume with that file. The desk has no cloud sync or automatic persistence. Do not enter real data in the sample project.
4. Record each cause consistently. The desk compares normalized labels across current findings. It cannot recognize unrelated labels for the same cause. Ready means the document checks passed. A reviewer still needs to assess the evidence.

## Independent sign-off

- The reviewer opens **reviewer.html** on their own trusted device, chooses **Create reviewer key**, enters a long unique passphrase, and saves both files. The encrypted private key and passphrase stay with the reviewer. Keep backups separately. A lost key cannot be recovered from the public card.
- The author pins only the **public** card and confirms its full fingerprint directly with the reviewer. The public card is fixed for that workspace. For a different reviewer, start a new workspace and keep prior files.
- Choose **Save review packet** for a ready finding. Provide only that JSON to the authorized reviewer. It includes the report, exhibits, scope, recipient, author and public reviewer card. It excludes private notes and other findings.
- The reviewer opens the packet in **reviewer.html**, checks every exhibit and explains each decision. An optional second opinion can be loaded separately. It never selects an outcome. Use the private key file and passphrase to sign. Give the signed decision JSON to the author.
- The author selects **Import decision**. If returned, open **History** and use **Revise** to retain prior reasoning. If approved, **Export signed bundle** creates a local JSON file. The bundle includes the reviewer's reasons. Check everything for confidential information before distributing a copy.
- To verify independently, use **Verify bundle** on the reviewer page with a public card obtained separately. Check the recipient and report. **Save readable copy** gives you the text. Keep the signed JSON for verification.
- Under **History**, add notes or record known external status changes. These private notes leave the approved content intact. Save the workspace again. No control sends a report.

## Limits and trust

The browser and CLI make no network calls and have no payment features. Workspaces and reports are plain text. Keep them in private storage. The privacy screen can miss sensitive values or flag harmless text. Inspect every exhibit yourself. Only text is supported. Files are limited to 8 MiB, with up to 150 revisions per workspace and 12 exhibits per finding. Use [the format guide](buggsbounty-review/references/format.md) for field limits.

A valid signature shows that the corresponding key signed the included material. Confirm identity, role separation and the trusted fingerprint outside the workspace. The app cannot prove the original observations, prevent someone from editing a private file or enforce permissions in other programs. Labels such as production reflect supplied records. The desk never connects to a target.

## Optional Codex skills

The extracted folders **buggsbounty-review** and **buggsbounty-reviewer** are independent skills. Point your agent to the relevant SKILL.md or place the folders in a project’s .agents/skills directory if you choose to install them. Keep the original extracted folder intact for the desk. No skill has been installed automatically.

- Use `$buggsbounty-review` to check a redacted workspace and prepare review packets. The included [CLI](buggsbounty-review/references/commands.md) needs Node 22 or later.
- In a fresh, separately authorized session, use `$buggsbounty-reviewer` on a redacted packet to save a second opinion as JSON. The independent human reviewer can open that file in **Open second opinion**. Never supply a reviewer key or passphrase to an agent.

Model services have their own data handling, pricing and usage limits. These skills do not invoke any service on their own.

## Check the release

Run from this directory with Node 22 or later. No package installation is required.

```text
node --test tests/review.test.cjs
node benchmark/run.cjs
```

The second command scores a saved blind assessment of six statements based on [three public incident reports](benchmark/sources.md). To evaluate another reviewer, give only benchmark/packet.json and the reviewer skill to a fresh session. Run the scorer with the resulting file.

```text
node benchmark/run.cjs advice.json
node benchmark/run.cjs advice.json elapsedMilliseconds inputTokens outputTokens
```

The last three arguments are optional measured integers. Unknown values remain null. The scorer times validation and scoring locally. Its timing excludes the model review. This small exercise measures interpretation of supplied records only.
