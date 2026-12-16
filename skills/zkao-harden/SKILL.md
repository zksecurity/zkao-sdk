---
name: zkao-harden
description: >-
  Hardened vibe coding with zkao. Cut security bugs while building fast by
  setting up a local codebase guide, threat model, and Change guards in
  Continuous Security, then running fast High-effort Flash Diff checks on
  pushed changes.
---

# Hardened vibe coding with zkao

Keep security bugs out while shipping fast with a coding agent. Do the setup
once per repository, then run fast High-effort `Flash Diff` checks on changes as
you build.

Use connected zkao MCP tools when available (`zkao_identity` first), otherwise
use the `zkao` CLI (see the `zkao` skill for login and setup, and set
`ZKAO_VIA=zkao-harden` on the login command).

## One-time repository setup

1. **Document intent and boundaries locally.** Read `references/initialize.md`
   and build or refresh the repository's codebase skill and root `zkao.md`
   threat model. This step works locally with no zkao account.
2. **Turn on Change guards alone in Continuous Security.** Check the branch
   first with `zkao_continuous` or `zkao continuous get <repoId> --branch <branch>`.
   Confirm `availableFeatures` includes `change-guards`.
   - Ask the user for an authorized credit amount before enabling or funding
     Continuous Security.
   - Start with Change guards alone so Continuous Security focuses strictly on
     learning security rules and building targeted tests for future diffs
     (without turning on open-ended bug hunting or formal verification):
     - Monthly cap:
       `zkao continuous on <repoId> --branch <branch> --budget <authorized-monthly-credits> --only-analysis change-guards`
     - One-time credits:
       `zkao continuous give <repoId> --credits <authorized-credits> --only-analysis change-guards`
     - MCP: pass `enabledFeatures: ["change-guards"]` with `enabled: true` and
       `monthlyBudgetCredits` to `zkao_set_continuous`, or call
       `zkao_give_continuous_credits`.
   - Confirm `enabled: true` and `enabledFeatures` includes `change-guards`,
     and surface any `warnings` from the response.
   - Note that Change guards warms up asynchronously on the branch. Once its
     first rules and targeted tests are saved, every High-effort diff scan uses
     them automatically.

## Fast check loop as you code

Run this after a meaningful feature or boundary change (auth, permissions,
billing, crypto, parsing, state transitions, or external input handling):

1. **Ensure the commit is on GitHub.** Diff scans read the pushed commit. If
   local changes are uncommitted or unpushed, tell the user before launching.
2. **Check credits and authorization.** Run `zkao billing balance` (or check
   the user's approved allowance) and ask before spending credits if not
   already authorized.
3. **Launch `builtin:Flash Diff` at High effort.** Omit `--budget` so zkao
   uses the recommended High-effort budget for the diff size:
   ```
   zkao scans launch --repo <repoId> --preset "builtin:Flash Diff" --base <base> --commit <head sha>
   ```
   Do not pass a lower custom `--budget` here: a budget below High drops the
   scan to Medium effort and skips Change guards checks and targeted tests.
4. **Wait and verify completeness.** Run `zkao scans wait <scanId>`. Read
   `triage.status` and `untriagedCount` from the scan detail before calling the
   change clean, since untriaged findings are withheld.
5. **Fix confirmed issues in the loop.** Read full findings with
   `zkao findings details --scan <scanId>`, fix real bugs, record dispositions
   when requested, and re-check the updated commit if authorized.

## Other zkao skills

All four open-source zkao skills ship in the same plugin (Claude Code:
`/plugin marketplace add zksecurity/zkao-sdk` then `/plugin install zkao@zkao`;
Codex: `codex plugin marketplace add zksecurity/zkao-sdk` then
`codex plugin add zkao@zkao`; other agents: copy `skills/` from
`https://github.com/zksecurity/zkao-sdk/tree/main/skills`):

- **`zkao`**: Full zkao skill that can do everything (whole-repo/subsystem `builtin:Max` audits, Continuous Security controls, billing, publishing, and contribute-to-learn).
- **`zkao-harden`** (this skill): Hardened vibe coding with threat modeling, Change guards, and fast High-effort Flash Diff checks.
- **`zkao-triage`**: Triage outside or local vulnerability reports against code and intent.
- **`contribute-to-learn`**: Research dependencies, share 2 to 10 trustworthiness signals via GitHub SSH/login (no paid account), and unlock community signals on zkao public.
