# CI/CD, GitHub Actions with AI agents, and dependency risk

Adapted from the Trail of Bits `agentic-actions-auditor` and `supply-chain-risk-auditor` skills (vendored, with nine detailed vector files in `vendor/trailofbits-skills/plugins/agentic-actions-auditor/skills/agentic-actions-auditor/references/`). Use only on repositories and organizations that are in scope. Never trigger a workflow in a repository you do not own or have permission to test; static review of workflow files is usually enough to write a report.

## Mechanism you must understand

A GitHub Action that runs an AI agent (Claude Code Action, Gemini CLI, OpenAI Codex action, GitHub AI Inference) processes text that an outside user can write: issue titles and bodies, comments, PR titles and bodies, branch names, commit messages. If the workflow runs with secrets or write tokens, the attacker's text becomes instructions executed with those privileges.

Attacker-controlled contexts (dangerous ones usually end in `body`, `title`, `head_ref`, `ref`, `label`, `message`, `name`, `email`):
`github.event.issue.title/body`, `github.event.comment.body`, `github.event.pull_request.title/body/head.ref/head.sha`, `github.event.review.body`, `github.event.discussion.*`, `github.event.head_commit.message`, `github.head_ref`.

High-risk triggers: `issues`, `issue_comment`, `pull_request_target` (runs in the base branch context **with secrets**), `discussion`, `workflow_run`, `workflow_dispatch`. Plain `pull_request` from forks normally gets no secrets, and `push` to a protected branch needs write access.

Three ways attacker text reaches the agent:
1. Direct expression in the prompt field (`${{ github.event.issue.body }}`).
2. Env var intermediary: `env: BODY: ${{ ... }}`, then the prompt says "read $BODY". The prompt itself contains no expression.
3. Runtime fetch: the prompt tells the agent to run `gh issue view N`, so the YAML looks clean.

## Nine vectors

| Vec | Pattern | What to look for |
|---|---|---|
| A | Env var intermediary | `env:` entries fed from attacker contexts that the prompt references |
| B | Direct expression injection | `${{ github.event.* }}` inside `prompt`, `direct_prompt`, `claude_args`, `prompt-file`, `system-prompt` |
| C | CLI data fetch | The prompt tells the agent to `gh issue view`, `gh pr diff`, or read comments |
| D | `pull_request_target` + PR head checkout | `actions/checkout` with `ref: ${{ github.event.pull_request.head.sha }}` and secrets available; agent reads attacker files |
| E | Error log injection | `workflow_run` or `workflow_dispatch` feeding CI logs or build output into the prompt; attacker causes crafted compiler or test output |
| F | Subshell expansion in tool allowlists | An "allowed" tool like `echo` or `Bash(echo:*)` still evaluates `$(...)`, so `echo $(env)` runs arbitrary commands |
| G | Eval of AI output | A later `run:` step uses `eval`, `bash -c`, or unquoted expansion on the agent's output |
| H | Dangerous sandbox configs | `--allowedTools Bash(*)`, `sandbox: danger-full-access`, `safety-strategy: unsafe`, `--yolo`, `"sandbox": false` |
| I | Wildcard user allowlists | `allowed_non_write_users: "*"`, `allowed_bots: "*"`, `allow-users: "*"` so any GitHub user can trigger the agent |

Vectors A to E are how attacker text arrives. F, G, H, I are the multiplier: they decide the blast radius once injection works. A finding usually needs one entry vector plus a privileged capability (secrets, write token, shell).

Version notes from the auditor: `claude-code-action` renamed inputs at v1 (`direct_prompt` and `override_prompt` became `prompt`; `allowed_tools` became `claude_args: --allowedTools`; `custom_instructions` became `--append-system-prompt`). Both sets appear in the wild, and the ref after `@` does not tell which set is used. Allowlist syntax differs too: v0.x splits on commas, v1 `claude_args` on spaces.

## How to review a repository (static, no triggering)

1. List workflows: `.github/workflows/*.yml`, plus reusable workflows and composite actions they call (resolve `uses:` across files).
2. Find AI action steps by `uses:` (`anthropics/claude-code-action`, `google-github-actions/run-gemini-cli`, `openai/codex-action`, `actions/ai-inference`).
3. For each, record triggers, permissions, secrets, tools allowed, sandbox, user allowlists, and every prompt-bearing field.
4. Trace attacker contexts into those fields (vectors A to C). Check checkout steps (D), CI log inputs (E).
5. Check how outputs are consumed (G).
6. Decide whether an external user can actually trigger it: public repo, who can open issues or PRs, `author_association` checks, required labels.
7. Report only chains where attacker input reaches the agent **and** a privileged action is possible. Mark the rest as hardening notes.

## Proof

- Show the workflow file, commit SHA, the triggering condition, the attacker-controlled field, and the privileged capability.
- Dynamic proof is only acceptable in your own fork or test repository replicating the workflow, never in the target's repository unless the program explicitly allows it.
- Distinguish "can influence the agent's text" from "can execute commands with secrets".

## Other CI weaknesses (same hunt)

- `pull_request_target` or `workflow_run` that checks out and runs PR code.
- `${{ }}` injection in `run:` (script injection via title, branch or commit message).
- Unpinned third-party actions (tags instead of SHAs), mutable references to action versions.
- `GITHUB_TOKEN` with excessive `permissions:`; secrets echoed to logs; artifacts containing tokens.
- Self-hosted runners on public repositories.

## Dependency and supply-chain risk (when in scope)

The `supply-chain-risk-auditor` plugin measures, via scripts, what is easy to get wrong by hand:

- version-matched advisories for direct dependencies and the full lockfile tree,
- abandoned or archived upstreams,
- npm publisher concentration (maintainer ACL, not GitHub contributor counts),
- install-time scripts (`npm ci --ignore-scripts` viable?).

Rules: unavailable data is not evidence of risk; a run that measured nothing is not a clean result; do not estimate download counts or maintainers from memory. Dependency findings are only reportable when the vulnerable code is reachable in the target (brocard 3), and most programs exclude "outdated library" reports without a working exploit.

Dependency confusion and namespace takeover: look for internal package names in public manifests or bundles that are not registered publicly. Prove with a harmless callback package only where the program permits it, and follow its rules exactly.
