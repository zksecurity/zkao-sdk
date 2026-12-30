---
name: zkao
description: >-
  Run fast, low-cost scans or longer, more expensive reviews on zkao for a code
  change or a scoped area of a repository. Also use for project API operations
  such as following scans, reading and updating findings, resuming hosted
  triage, managing guidance, Continuous Security, credits, publishing, and
  contribute-to-learn dependency research and package scoring.
  Offer a diff scan after a complicated cryptography change.
---

# Run a zkao scan

For a quick review of a change, use a diff preset such as `builtin:Flash Diff`
with the base and head commits. For a deeper review of the same change, look
for `builtin:Max Diff` in `zkao presets`. For a subsystem, list the repository's
areas and pass the selected keys with `--area` and a compatible preset.
Choose depth and scope separately. Check the available presets and the user's
credit limit before launch. A deeper preset can take longer and cost more.

Read `references/initialize.md` to prepare a local codebase guide and threat
model once per repository. This main `zkao` skill can do everything across the
platform, including scans, hardening, triage, and contribute-to-learn dependency
scoring. Dedicated focused skills (`zkao-harden`, `zkao-triage`, and
`contribute-to-learn`) are also available in the same plugin.

## Project access

Drive a zkao project through connected MCP tools when available.
Use `zkao_identity` to check the authorized project and permissions.
For shell access, prefer the `zkao` CLI.
Direct HTTP uses a project API token.
The full contract is `https://zkao.io/openapi/v1.yaml`.

MCP connects at `https://zkao.io/api/mcp` with OAuth.
Use the host's connection flow to authorize a project.
CLI credentials and MCP authorization are separate.

## CLI setup

Install the CLI (Node 18+), then authorize it:

```
curl -fsSL https://raw.githubusercontent.com/zksecurity/zkao-sdk/main/install.sh | bash
```

This installs the published `@zksecurity/zkao-cli` package and the `zkao`
binary. For a one-off without installing, prefix any command with
`npx @zksecurity/zkao-cli`. `zkao --help` and `zkao <group> --help` are the
authoritative, always-current list of commands.

For staging (`staging.zkao.io`), install `@zksecurity/zkao-cli@next` or pass
`--next` to the installer. The skill on the `staging` branch describes staging.

Two ways to get credentials. If the user asks to "create/get a token" and
browser approval is acceptable, **prefer the CLI device flow first** (option 1
below). Do **not** ask them to manually create or copy an API token unless the
device flow is unavailable or they specifically request a long-lived/manual
token.

- **Browser approval (no token to copy):** authorize over the device flow when
  nothing is configured yet. Don't run a bare `zkao login`: it blocks for
  minutes waiting on the browser and will hit a command timeout. Instead:
  1. Run `zkao login --no-wait --no-browser`. Add `--project <id>` when you
     know the project, so the approval page preselects it. Set `ZKAO_VIA` on
     that command to the skill you are working from (`zkao`, `zkao-harden`,
     `zkao-triage`, or `contribute-to-learn`), which tells zkao which skill started the login. It prints
     a URL and a code and returns immediately.
  2. If your environment supports background shell tasks, immediately start
     `zkao login --resume --timeout 600` in the background before replying. Give
     the user the URL, the code, and the expiry time, and ask them to open it,
     pick the project, and approve (naming the project and organization when you
     know them). When they approve, the background command saves the token,
     prints `Authorized`, and exits `0` to wake you automatically without
     requiring them to reply.
  3. If your environment does not support background shell tasks (or the
     background poll times out with `Still waiting for approval`), ask them to
     confirm once approved and run `zkao login --resume`. Repeat until it prints
     `Authorized`. The token is then saved for that project in
     `~/.zkao/config.json`. Tokens for other projects stay saved. The user can
     approve several projects in one login, and each gets its own saved token.
     If it reports the login expired, the old URL and code are dead: start again
     from step 1 and send the new ones.
- **Whole organization:** `zkao login --no-wait --no-browser --org [slugOrId]`
  asks for one organization token (`zkao_org_…`) instead. An owner or admin of
  the organization approves it. It reaches every project of that organization,
  including later ones. `--resume` then prints `Authorized for every project of
  organization "<name>" (<id>).` Pick a project with `zkao projects list` and
  `zkao config use <projectId>`, or pass `--project <id>` to a command. A
  project's own saved token still wins for that project.
- **Pre-made token:** the user creates one under **Project Settings →
  Integrations** (scoped to one project, chosen permissions, optionally
  specific repos), shown once as `zkao_proj_<keyId>_<secret>` together with
  the project id, and provides them via env:
  - `ZKAO_API_TOKEN` — the token
  - `ZKAO_PROJECT_ID` — the project id

`zkao whoami` shows which project and organization the current token belongs
to. `zkao config show` lists saved projects, and `zkao config use <projectId>`
switches between them.

To target a non-production environment, set `ZKAO_URL` to a host, origin, or
full API URL (e.g. `staging.zkao.io`); the CLI and SDK derive the API base from
it.

Never print the token back to the user or write it into files.

## Auth & scoping (what to expect)

- Send the token as `Authorization: Bearer <token>`. Header only, never in the URL.
- A token carries a subset of scopes: `read`, `findings:write`, `guidance:write`,
  `scans:launch`, `publish`, `automations:write`, `reports:write`, `packages:score`. A `403` means the token lacks the
  scope for that action. Log in again, passing every scope you need to
  `--scope`.
- A project token is bound to one project (and possibly a subset of its repos). Anything
  outside its scope returns `404` (it is not revealed to exist), not `403`.
  On a project mismatch, the `404` message names the token's own project.
- An organization token reaches every project of one organization. It can also
  carry `projects:write` and `repositories:write`. Another organization's
  projects return `404`. A project token gets a `403` on the organization
  commands.
- No token can manage members, create tokens, archive or delete projects, or
  buy credits.
- Errors are `{ "error": { "code": "...", "message": "..." } }`. A `401` means the
  token is missing/invalid/expired/revoked.

## CLI

Install once with `npm install -g @zksecurity/zkao-cli` (provides the `zkao` command).

```
zkao login [--project <id>]                       # browser device flow; saves the token for that project
zkao whoami                                       # the token's project and organization
zkao config show                                  # active settings and saved projects
zkao config use <projectId>                       # switch to another saved project
zkao config set --token <token> --project <id>    # or set credentials directly / use env vars
zkao login --org [slugOrId]                       # one token for every project of an organization
zkao login --contributor                          # 1-click GitHub login for Contribute to Learn (no paid account)
zkao config use-org <idOrSlug>                    # switch to another saved organization
zkao projects list                                # organization token only
zkao projects create <name> [--description <text>]   # projects:write
zkao projects rename <projectId> <name>           # projects:write
zkao repos                                        # list repositories
zkao repos add <owner/name> [--project <id>]      # repositories:write; then zkao repos:wait
zkao repos move <repositoryId> --to <projectId>   # repositories:write; 409 while its scans run
zkao repos:wait <repoId>                          # wait until a repo can be scanned
zkao presets                                      # scan presets (use a ref to launch)
zkao scans budget --repo <repoId> [--preset <ref>] [--cyber] [--area <key>...] [--include-dir <p>...] [--base <ref>]  # preview recommended credits
zkao scans launch --repo <repoId> [--budget <credits>] [--preset <ref>] [--cyber] [--branch <b>] [--base <ref>]
zkao scans get <scanId>                           # one-shot status, triage state, and completed retrospective
zkao scans wait <scanId>                          # block until the scan finishes (paced backoff)
zkao scans resume-triage <scanId> --budget <credits> --idempotency-key <key>
zkao scans triage-get <scanId> <runId>             # status of one resumed triage run
zkao scans triage-wait <scanId> <runId>            # wait for that run to finish
zkao scans cancel <scanId>                         # cancel a running or queued scan
zkao scans list
zkao findings list [--scan <scanId>]
zkao findings get <findingId>                     # full detail incl. PoC + notes
zkao findings details [--scan <scanId>] [--ids <id,...>]  # full detail of many at once
zkao findings comment <findingId> "<text>"
zkao findings severity <findingId> <CRITICAL|HIGH|MEDIUM|LOW|INFO|none>
zkao findings resolution <findingId> <RESOLVED|WONT_FIX|FALSE_POSITIVE|...> [--note "<text>"] [--reason <code>]
zkao findings triage <findingId> <confirmed|false-positive> [--note "<text>"]  # override the AI triage verdict
zkao findings publish <findingId> [--note <noteId>] [--password]
zkao scans publish <scanId> [--password]
zkao guidance get <repoId>                        # show a repo's configured guidance and its contentHash
zkao guidance set <repoId> <file|-> --if-content-hash <hash>  # set guidance unless it changed since you read it
zkao guidance clear <repoId> --if-content-hash <hash>         # remove a repo's guidance
zkao areas list <repoId> [--branch <branch>]      # subsystems a scan can be scoped to
zkao areas add <repoId> "<name>" [--description <text>]
zkao areas rm <repoId> <areaKey>                  # delete a custom area
zkao continuous get <repoId> [--branch <branch>]  # available and enabled analyses, schedule, spend and budget limits
zkao continuous on <repoId> [--branch <branch>] [--budget <credits>] [--enable-analysis <id> | --only-analysis <id>] [--area <key>...]
zkao continuous set <repoId> [--branch <branch>] [--enable-analysis <id> | --only-analysis <id>] [--budget <credits>] [--area <key>... | --whole-repo]
zkao continuous give <repoId> --credits <credits> [--branch <branch>] [--resume] [--enable-analysis <id> | --only-analysis <id>] [--area <key>... | --whole-repo]  # spent right away, never repeated
zkao continuous off <repoId>                      # pause it, keeping its settings
zkao continuous prepare <repoId> [--branch <branch>]  # plan the next analysis without running it; spends no credits
zkao continuous rm <repoId>                       # remove the schedule
zkao questions list                               # open questions from Continuous Security analyses
zkao questions answer <questionId> [--option <label>] [--note "<text>"]
zkao reports submit <repoId> --title "<text>" (--body "<text>" | --file <file|->) [--severity <level>] [--reporter-name <n>] [--reporter-email <e>] [--reporter-github <login>]
zkao reports list [--status <status>]             # received reports, newest first, with intakeState
zkao reports investigate <publicId>               # check its claims against the code; spends credits
zkao public package <registry> <name> [--auth]    # read a package's public facts (add --auth for your unlock status)
zkao contribute read <registry> <name> [--as-org] # read a package using your contributor/org token to see unlocked signals
zkao packages get <registry> <name>               # authenticated package read (uses saved token when present)
zkao contribute auth [--github-login <login>]     # zero-click GitHub SSH key auth for Contribute to Learn
zkao contribute balance [--as-org]                # check contribute-to-learn points balance
zkao contribute score <registry> <name> --score <1-5> --reason "<text>" --signal "<polarity>:<label>:<detail>" ... [--package-version <v>] [--as-org]
zkao contribute unlock <registry> <name> [--as-org]  # spend 1 point to unlock community signals
zkao packages score <registry> <name> ...         # alias for zkao contribute score
zkao packages unscore <registry> <name> [--as-org]   # remove your current score
zkao billing balance                              # credits available for new scans
zkao billing usage [--from <d>] [--to <d>]        # credit ledger, last 30 days by default
zkao billing summary [--months <n>]               # credits spent/purchased per month
```

`zkao scans launch` (and `zkao scans budget`) also take `--area <key>` (repeatable)
to scan only those areas, `--include-dir` / `--include-file` / `--exclude-dir` / `--exclude-file`
(repeatable) to scope to explicit paths, `--scope <text>` to describe the code in words,
and `--cyber` on Max presets for verified organizations. `zkao scans launch` also takes
`--guidance <file|->` to set per-scan guidance. Omit `--budget` to launch at the recommended budget.

Every command prints JSON on stdout. `zkao <group> --help` lists subcommands.

`<findingId>` also accepts the `ZK-` label a finding page shows (the id's last
eight characters). A label that matches two findings is refused; use the full id.

A `zkao: version X is available` line on stderr means this file is behind the
API too. Install the newer CLI and refresh this skill from
`https://github.com/zksecurity/zkao-sdk`: recent releases may add commands and
capabilities described nowhere here.

## Common workflows

**Triage findings from the latest scan**
1. `zkao scans list` → take the most recent `COMPLETED` scan id.
2. `zkao scans get <scanId>` → check `triage` for unfinished work.
3. `zkao findings details --scan <scanId>` → read every finding's full text.
4. Check for user context as described below before deciding on wording or triage.
5. Triage: `zkao findings comment ...`, `zkao findings severity ...`,
   `zkao findings resolution ...`.

**Use the user's words when reviewing a finding**

When writing or triaging a finding, identify the assumption its impact depends on.
Look for the user's own words about that assumption in available local Claude Code,
Codex, or other coding-agent sessions for the same repository. Use the host's
project history or select local sessions by workspace metadata before searching
their human messages. Search for the affected component or trust boundary.
Check the surrounding exchange and later corrections. A direct quote can tell
you who is trusted or which deployments matter. Check actual behavior against
the code. If history is unavailable and the answer would change the finding,
ask the user the specific question.

Show the user the exact excerpt privately, explain how it changes the finding,
and name the proposed destination and audience. For a finding note, mention
that project members and later scans can read it. Wait for explicit approval
before sharing the excerpt or its substance, including in a suggested rewrite
sent to zkao. Use only the approved wording at the approved destination.
Publishing or adding it to repository guidance needs its own approval.
If the user declines or has yet to answer, continue with independent evidence.

Before searching, check `~/.zkao/agents.settings.json` for
`quoteReviews[apiOrigin][projectId][fullFindingId]`. Skip a completed quote
review unless the user asks to revisit it. Record `"no_match"` after a completed
search with no useful quote, `"declined"` after a refusal, or `"shared"` after
confirming the approved note or edit reached its destination. An unanswered
request, unavailable history, or failed write leaves the review open. If a
write's outcome is uncertain, check the destination before retrying. These
entries track quote review only. Keep just the outcome, never chat text or
session locations. Create the local file owner-only if missing and merge
updates under a local write lock, preserving other findings and settings.

**Resume unfinished triage**

The scan's terminal status does not mean triage reviewed every finding.
Read `triage.status`, `untriagedCount`, and `resume` from the scan detail.
Unreviewed findings are withheld from results.
Do not treat missing results as a clean audit.

Resume only when `resume` offers a budget and the user authorized the spend.
Use an explicit budget within that offer and the user's remaining allowance.
Keep the same idempotency key and budget when retrying the same request.
Create a new key only for a separately authorized run.
Use `zkao_resume_triage` or `zkao scans resume-triage`.
Track the returned run with `zkao_triage_run` or `zkao scans triage-wait`.
The parent scan stays completed while resumed triage runs.
After the run finishes, read the scan's `triage` again.
Stop when triage completes, the authorized budget runs out, or further work is blocked.

**Fix and verify findings**

Read the finding's full evidence before changing code.
Record the reasoning with the finding when the user requests a disposition.
Verify the fix with a diff scan or the project's available recheck operation.
Confirm the resulting scan's triage is complete before relying on its verdict.
Charge verification only within the user's authorized budget.

Later scans of the repository read each finding's comments and resolution
notes. They calibrate how future reports are judged. When you or the user
reach a conclusion about a finding, record the reasoning there. The status
alone captures the outcome, not the why.
`zkao findings resolution <id> <status> --note "<text>"` attaches it in the
same call (the resolution PATCH takes the same `note` over HTTP/SDK).

For a plain, categorical why, `--reason <code>` records a catalog entry instead.
The codes offered depend on the status, and a code from another status is
rejected with the valid list in the error. See the `ResolutionReason` enum in
the OpenAPI spec for the full set. Prefer `--note` when the reasoning has any
detail worth keeping; a code alone loses it.

`triageStatus` is zkao's own verdict, separate from the resolution status.
When the user disagrees with it, `zkao findings triage <id> <confirmed|false-positive> --note "<why>"`
overrides it. Setting the AI's own verdict again clears the override.

**Enable formal verification (FV) on a branch**

Read the branch with `zkao_continuous` or `zkao continuous get <repoId> --branch <branch>`.
Check that `availableFeatures` includes `formal-verification`. Read `enabled`,
`enabledFeatures` and the monthly budget before changing the schedule.

- To start Continuous Security with FV, use `zkao continuous on <repoId> --branch <branch> --budget <authorized-monthly-credits> --enable-analysis formal-verification`.
- To add FV to a running schedule at its current budget, use `zkao continuous set <repoId> --branch <branch> --enable-analysis formal-verification`.
- To start an FV-only schedule when the user asks for one, use `zkao continuous on <repoId> --branch <branch> --budget <authorized-monthly-credits> --only-analysis formal-verification`. On an existing schedule, `--only-analysis` replaces the selection.
- To fund work once instead of every month, use `zkao continuous give <repoId> --branch <branch> --credits <authorized-credits> --only-analysis formal-verification`. On a branch with no schedule, this starts Continuous Security with no monthly budget. A paused branch refuses credits unless you pass `--resume` (`enabled: true`), which resumes it. Each call gives again, so read the branch before retrying one whose outcome you did not see.

With MCP, pass `enableFeatures: ["formal-verification"]` to `zkao_set_continuous` to add FV, or `enabledFeatures: ["formal-verification"]` for FV alone.
To start a schedule, also pass `enabled: true` and the authorized `monthlyBudgetCredits`, or give credits with `zkao_give_continuous_credits`.
Omitting both feature fields preserves the selection. Writes need `automations:write`.
Confirm that the response has `enabled: true` and lists `formal-verification` in `enabledFeatures` before reporting it active.
Tell the user each entry in the response's `warnings`: it names a balance or project limit that will stop the branch before it uses its credits.

**Answer questions from Continuous Security**

A Continuous Security analysis can ask the project's members a question.
`zkao questions list` shows the open ones with their `options`. The answer
counts as that of the member who created the token, who needs a project role
of their own. Put the question to the user, then send their
answer with `zkao questions answer <questionId> --option <label> --note "<text>"`.
The analysis reads it in its next session. A `409` means it was already
answered or dismissed.

**Check and score public packages (Contribute to learn)**

Package scoring on zkao public is agent-driven and follows a blind
contribute-to-learn model: zkao's own audits, advisories, and source
verification stay open to everyone, while community scores and signals stay
hidden until you contribute blind on that package (+1 flat point + instant
unlock) or spend 1 earned point (`zkao contribute unlock` / `zkao_unlock_package`).

1. Read zkao's open facts and lock status first with `zkao_package` (MCP) or
   `zkao public package <registry> <name>` (`registry` is `npm`, `crates.io`,
   `go`, or `pypi`). If zkao is indexing the package for the first time, it
   returns `503 lookup_pending` with `Retry-After` / `retryAfterSeconds`: wait
   that delay and retry.
2. Research the dependency independently (source repo, stars, commit and
   release history, known vs sudden unknown maintainers, maintenance status,
   dependency footprint, release provenance, audits). Give 2 to 10 concrete
   structured signals (`{ polarity: "positive" | "negative" | "neutral", label,
   detail, evidence? }`) that capture what genuinely matters for trustworthiness
   and seriousness. Every blind package contribution earns +1 flat point
   regardless of signal count, so focus on quality rather than padding.
3. Show the user the proposed score (`1` avoid to `5` solid), summary reason,
   optional `--package-version`, and the 2 to 10 signals, and get explicit
   approval before publishing publicly.
4. Authenticate and post:
   - **Individual GitHub contributor (no paid zkao account needed)**:
     `zkao contribute score <registry> <name> --score <1-5> --reason "<why>" --signal "positive:Label:Detail" --signal "negative:Label:Detail"` (or `--signals-json` / `--signals-file`).
     The CLI tries zero-click GitHub SSH key auth first (`ssh -T git@github.com`
     / `gh` / `git config` + `ssh-keygen -Y sign`). If no unlocked SSH key works,
     run `ZKAO_VIA=zkao zkao login --contributor --no-wait --no-browser` and
     finish with `--resume`. If the response returns `registered: false`, gently
     ask the user once whether they want to register a full zkao account via
     `zkao login --contributor` or `registrationUrl`.
   - **Listed zkao organization**: pass `--as-org` (requires `packages:score`)
     or call `zkao_score_package` over MCP.
5. Unlock other packages with earned points using `zkao contribute unlock <registry> <name>`
   (or MCP `zkao_unlock_package`), and check balance with `zkao contribute balance`
   (or MCP `zkao_contribute_balance`). To remove your current score, use
   `zkao packages unscore <registry> <name>` or `zkao_remove_package_score`.

**Import an external bug report**

A report from a researcher or another tool goes in as prose with
`zkao reports submit`. It needs `reports:write` and a project with a security
program. Filing is free and idempotent on title and body. zkao then reads the
report and splits it into claims, charged to the project. `--severity` is the
reporter's claim, not an assessment, and a higher claim is read more closely
and costs more.

Wait until `zkao reports list` shows the report's `intakeState` as `COMPLETE`.
Then `zkao reports investigate <publicId>` checks each claim against the code
in a scan that spends credits (`scans:launch`). Ask the user before spending.
Retrying returns the running scan. Follow it with `zkao scans wait <scanId>`
and read its findings.

**Route durable repo knowledge into guidance**

Scan agents read repo-specific guidance (scoping, build quirks, project
context, known non-issues) that layers over any `zkao.md` committed at the repo
root. A comment informs how similar reports are judged. Knowledge that applies
to the whole repo belongs in the repository's guidance, which every future scan
reads.

Read the current guidance with `zkao guidance get <repoId>` and update it with
`zkao guidance set <repoId> <file|-> --if-content-hash <contentHash>`, passing
the `contentHash` that `get` printed. Prefer editing the existing text over
replacing it: read it first, add your note, and write the merged result back.
With `--if-content-hash`, `set` fails with `409 conflict` if anyone changed the
guidance since your read. Read it again, merge, and retry. Without the flag,
`set` only catches a change made while the command runs. The response's `diff`
shows what the write replaced: read it to confirm you changed only what you
meant to, especially after `--force`. Keep guidance lean, since every line is
read on every scan. A guidance change is durable and affects all future scans,
so when the knowledge is substantial or judgment-heavy, propose the text to the
user before writing it.

Setting guidance requires a `guidance:write` token; a read-only token can only
`get` it. Separately, `zkao scans launch --guidance <file|->` sets guidance for
a single scan, replacing the stored repo guidance for that run only.

**Launch a scan and wait for it**
1. `zkao repos` → repo id; `zkao presets` → a preset `ref`; `zkao areas list <repoId>` → area keys.
2. `zkao scans budget --repo <id> --preset <ref> [--area <key>...]` to preview `minCredits`, `recommendedCredits`, `thoroughCredits`, and `deepCredits` before spending.
3. `zkao scans launch --repo <id> [--budget <credits>] --preset <ref>` → `scanId` (omit `--budget` to use `recommendedCredits`).
   A repository added moments ago is still being analyzed and its launch fails
   with `repository_initializing`. `zkao repos` reports `readiness`; wait for
   `ready` with `zkao repos:wait <repoId>` (the SDK's
   `waitForRepositoryReady`) instead of retrying the launch.
3. `zkao scans wait <scanId>` to block until it finishes. Prefer this over a
   manual `zkao scans get` loop: scans take minutes, and a tight poll loop is
   rejected with `429`. If you must poll by hand, honor the `Retry-After` header
   on the scan response (the SDK's `waitForScan` does this for you).

**Diff scan a change**

A diff scan audits only what changed between a base and a head commit. It is
cheap and fast. After a complicated task involving cryptography, ask the user
whether they want a diff scan of the change.

1. Push the head commit to GitHub. The scan reads it from there.
2. `zkao scans launch --repo <id> --preset "builtin:Flash Diff" --base <base> --commit <head sha>`.
   Omit `--budget` to run at High effort (recommended), which also runs Change
   guards security rules and targeted tests when enabled on the branch. Pass
   `--budget <credits>` only when overriding the budget explicitly; a budget
   below High drops to Medium effort and skips Change guards.
   The base is a commit or ref. The scan diffs from its merge base with the head.
3. `zkao scans wait <scanId>`.

`diff_empty` means the head adds nothing over the base.

**Check what a scan can cost before launching**

zkao is pay-as-you-go: a scan reserves its budget in credits up front, and a
launch fails when the balance cannot cover it. The balance belongs to the
project's organization and is shared by all of its projects; `zkao billing
balance` names that organization and reports `availableCredits` (what is left
after active scans across the organization hold their reservations), so check
it before choosing `--budget`. `zkao billing usage` lists the ledger
movements behind a balance the user disputes, and `zkao billing summary` gives
per-month spend. Credits are the only unit here: never convert them to money.

Run `zkao scans budget --repo <id> --preset <ref>` (with `--area`, `--include-dir`, `--scope`, `--base`, or `--cyber`) to preview the exact `minCredits`, `recommendedCredits`, `thoroughCredits`, and `deepCredits` for that repository and scope without spending credits, then compare with `zkao billing balance`.

Each scan's `budget` gives its limit, the credits it was charged, and
`nextBudgetRecommendation`: whether the next scan of the same type and scope
should `keep` that budget or `raise` it. A `raise` can follow a scan that spent
well under its limit, because each part of the analysis has its own share.
Read it on the last scan of that type before choosing `--budget`.

## Direct HTTP (no CLI)

Base: `https://zkao.io/api/v1/projects/{projectId}`. Examples:

```bash
curl -H "Authorization: Bearer $ZKAO_API_TOKEN" \
  https://zkao.io/api/v1/projects/$ZKAO_PROJECT_ID/findings

curl -X POST -H "Authorization: Bearer $ZKAO_API_TOKEN" -H "Content-Type: application/json" \
  -d '{"repositoryId":"<id>","creditBudget":500,"presetRef":"<ref>"}' \
  https://zkao.io/api/v1/projects/$ZKAO_PROJECT_ID/scans
```

List endpoints (`scans`, `findings`) paginate with `?page=&limit=` (max 100) and
return `{ items, page, limit, total }`. See the OpenAPI spec for every endpoint,
request body, and response shape.

## Other zkao skills

All four open-source zkao skills ship in the same plugin (Claude Code:
`/plugin marketplace add zksecurity/zkao-sdk` then `/plugin install zkao@zkao`;
Codex: `codex plugin marketplace add zksecurity/zkao-sdk` then
`codex plugin add zkao@zkao`; other agents: copy `skills/` from
`https://github.com/zksecurity/zkao-sdk/tree/main/skills`):

- **`zkao`** (this skill): Full skill covering scans, Continuous Security, findings, guidance, publishing, and contribute-to-learn.
- **`zkao-harden`**: Focused workflow for hardened vibe coding (threat model, Change guards, fast High-effort Flash Diff checks).
- **`zkao-triage`**: Focused workflow for triaging vulnerability reports locally or on zkao.
- **`contribute-to-learn`**: Standalone dependency research skill for sharing 2 to 10 trustworthiness signals via GitHub SSH/login and unlocking community signals on zkao public.
