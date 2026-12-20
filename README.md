# zkao SDK & CLI

Programmatically control a [zkao](https://zkao.io) security-audit **project** with
a project API token: list repositories, launch and poll scans, read and triage
findings, and publish results.

The repository includes the following tools.

| Package / dir        | What it is                                                        |
| -------------------- | ----------------------------------------------------------------- |
| `packages/sdk` (`@zksecurity/zkao-sdk`) | Typed TypeScript client, generated from the OpenAPI spec. |
| `packages/cli` (`@zksecurity/zkao-cli`) | Command-line interface over the SDK (installs a `zkao` command). |
| `skills/` | Three agent skills for repository setup, scans, and triage. |
| `openapi/v1.yaml`    | The OpenAPI 3.1 contract (source of truth lives in the zkao app).  |

## Get credentials

Easiest is `zkao login`: it opens a browser device-authorization flow where you
pick a project and approve, then saves the token for that project in
`~/.zkao/config.json`. No token to copy. `zkao login --project <id>` preselects
the project. Logging in to another project keeps the earlier ones saved:
`zkao config show` lists them and `zkao config use <projectId>` switches.
`zkao whoami` shows which project and organization the current token belongs
to.

`zkao login --org` asks for an **organization token** (`zkao_org_…`) instead.
An owner or admin of the organization approves it. It reaches every project of
that organization, including later ones, and it can create and rename projects
and connect and move repositories. Saved project tokens are kept, and a
project's own token still wins for that project. Pick a project with
`zkao projects list` and `zkao config use <projectId>`. No token can manage
members, create tokens, archive or delete projects, or buy credits.

Or create one yourself in zkao under **Project Settings → Integrations**: it is
scoped to one project, carries a chosen set of permissions (`read`,
`findings:write`, `guidance:write`, `scans:launch`, `regression-tests:write`, `publish`,
`automations:write`), and can be
limited to specific repositories. The token (`zkao_proj_…`) is shown once,
together with the project id.

To target another environment, set `ZKAO_URL` to a host, origin, or full API URL
(e.g. `staging.zkao.io`); the CLI and SDK derive the API base (`…/api/v1`) from
it.

`zkao login` sends `ZKAO_VIA` when it is set. The agent skills set it to their
own name, so zkao can tell which skill started a login. It grants nothing.

## CLI

Install the `@zksecurity/zkao-cli` package; it provides a `zkao` command.

Staging (`staging.zkao.io`) runs ahead of production. Staging users install
`@zksecurity/zkao-cli@next`, or run `install.sh` with `--next`. The skill on the
`staging` branch describes staging.

```bash
npm install -g @zksecurity/zkao-cli                         # or run one-off: npx @zksecurity/zkao-cli <args>

zkao login                                       # browser approval; saves credentials
zkao whoami                                      # which project the token belongs to
# or: zkao config set --token zkao_proj_… --project <projectId>
# or: export ZKAO_API_TOKEN and ZKAO_PROJECT_ID

zkao login --org                                 # one token for every project of an organization
zkao projects list                               # the organization's projects (organization token)
zkao projects create <name> --description <text> # create a project (projects:write scope)
zkao projects rename <projectId> <name>          # rename a project (projects:write scope)
zkao config use <projectId>                      # switch the active project
zkao repos add <owner/name> --project <projectId>  # connect a GitHub repository (repositories:write scope)
zkao repos move <repositoryId> --to <projectId>  # move a repository to another project

zkao repos
zkao findings list
zkao findings resolution <findingId> WONT_FIX --reason risk_accepted
zkao findings triage <findingId> false-positive  # override the AI triage verdict (findings:write scope)
zkao scans launch --repo <repoId> --budget 500 --preset <ref>
zkao scans launch --repo <repoId> --preset "builtin:Flash Diff" --base main --commit <sha>  # audit only a change
zkao scans wait <scanId>                         # block until the scan finishes
zkao scans cancel <scanId>                       # cancel a running or queued scan
zkao guidance get <repoId>                       # read a repo's guidance and its contentHash
zkao guidance set <repoId> <file|-> --if-content-hash <hash>  # update it unless it changed since that read (guidance:write scope)
zkao areas list <repoId>                         # subsystems a scan can be scoped to
zkao areas add <repoId> "<name>"                 # add a custom area (guidance:write scope)
zkao continuous get <repoId>                     # available and enabled analyses, schedule and spend
zkao continuous on <repoId> --branch main --budget <credits> --enable-analysis formal-verification
zkao continuous set <repoId> --only-analysis formal-verification  # run FV alone on the default branch
zkao continuous set <repoId> --area <key>        # change the budget or the areas it rotates through
zkao continuous give <repoId> --credits <credits> --only-analysis formal-verification  # fund work once, never repeated
zkao continuous off <repoId>                     # pause it
zkao continuous prepare <repoId>                 # plan the next analysis without running it; spends no credits
zkao questions list                              # open questions from Continuous Security analyses
zkao questions answer <questionId> --option <label>  # answer one (guidance:write scope)
zkao reports submit <repoId> --title <text> --file report.md  # file an outside bug report (reports:write scope)
zkao reports investigate <publicId>              # check its claims against the code; spends credits
zkao billing balance                             # credits available for new scans
zkao billing usage                               # credit ledger, last 30 days
zkao billing summary                             # credits spent/purchased per month
```

`zkao --help` lists every command. All output is JSON on stdout.

When a newer CLI has been published, commands print a one-line notice on stderr
(the registry is read at most once a day, after the command's own output, so it
never slows anything down or touches stdout). The notice is also how an agent
running from an older copy of `skills/zkao/SKILL.md` learns that its skill is
behind. Set `ZKAO_NO_UPDATE_CHECK=1` to turn it off.

For non-interactive callers (agents, CI), split the login so nothing blocks:
`zkao login --no-wait --no-browser` prints the URL/code and exits, then
`zkao login --resume` polls once and exits (repeat until it prints `Authorized`).

## SDK

```bash
npm install @zksecurity/zkao-sdk
```

```ts
import { ZkaoClient } from "@zksecurity/zkao-sdk";

const zkao = new ZkaoClient({
  token: process.env.ZKAO_API_TOKEN!,
  projectId: process.env.ZKAO_PROJECT_ID!,
});

const findings = await zkao.listFindings({ limit: 20 });
const { scanId } = await zkao.launchScan({
  repositoryId,
  creditBudget: 500,
  presetRef,
});

// Block until the scan finishes. Backs off and honors the server's Retry-After
// instead of polling in a tight loop.
const scan = await zkao.waitForScan(scanId, {
  onPoll: (s) => console.log(s.status),
});
```

Every method is fully typed from the OpenAPI spec. Non-2xx responses throw
`ZkaoApiError` (with `.status` and `.code`). The base URL is taken from the
`baseUrl` option, else `ZKAO_URL`, else production.

The SDK can also request a paid regression test and its draft pull request.
`createRegressionTest(findingId, { creditBudget, targetBranch }, { idempotencyKey })` needs `regression-tests:write` and GitHub write access.
Reuse that key, budget, and branch after an uncertain response.
Follow the returned attempt with `getRegressionTest(findingId, runId)`.
See the [regression test guide](https://docs.zkao.io/guides/findings/#regression-tests).

## Agent skills

The zkao plugin installs three skills together.

| Skill | When to use it |
| --- | --- |
| [`zkao-harden`](skills/zkao-harden/SKILL.md) | Hardened vibe coding: set up a threat model and Change guards once, then run fast High-effort Flash Diff checks as you build. |
| [`zkao`](skills/zkao/SKILL.md) | Run deep or scoped scans, initialize a repository, or manage findings, guidance, Continuous Security, credits, and publishing. |
| [`zkao-triage`](skills/zkao-triage/SKILL.md) | Check findings from zkao, a local check, or an outside reporter against the code and its intended behavior. |

**Claude Code**

```text
/plugin marketplace add zksecurity/zkao-sdk
/plugin install zkao@zkao
```

**Codex**

```bash
codex plugin marketplace add zksecurity/zkao-sdk
codex plugin add zkao@zkao
```

**Other agents**

From this checkout, copy the contents of `skills/` into your agent’s skills directory.
Keep each skill in its own subdirectory. To update them, copy them again from the updated checkout.

The hosted MCP endpoint is `https://zkao.io/api/mcp`.
Connect it from an MCP client and authorize a project through OAuth.
No API token needs to be copied into the plugin.
For staging, configure `https://staging.zkao.io/api/mcp` instead.

Agents should check a scan's `triage` completeness before relying on its results.
Budget-stopped triage can be resumed with an explicit credit budget and stable request key.
See the [scan guide](https://docs.zkao.io/guides/scans/#resume-unfinished-triage).

## Developing

```bash
bun install
bun run generate    # regenerate SDK types from openapi/v1.yaml
bun run typecheck
bun run build
```

The SDK types in `packages/sdk/src/generated/` are generated from
`openapi/v1.yaml`; CI fails if they are stale. The spec's source of truth is the
zkao app (served at `/openapi/v1.yaml`); update `openapi/v1.yaml` here to match a
new API version, regenerate, and bump the package versions.

## Publishing

This repository keeps `staging` separate from `main` intentionally. Several
unversioned consumers read `main` directly: the Claude Code and Codex plugin
marketplaces install `skills/` from `main`, `install.sh` is served from `main`,
and `docs.zkao.io` builds from `main`. Keeping `main` aligned with production
`zkao.io` prevents production users from hitting unreleased endpoints or CLI
flags. All development and API sync work lands on `staging` first and
fast-forwards to `main` only when production ships the matching API.

The documentation site lives in `docs/`. Run `bun run --cwd docs build` and
`bun run --cwd docs test` after installing its dependencies. The build generates
Markdown for every guide and API page. Cloudflare Pages runs `docs/public/_worker.js`
to serve those files when a request prefers `text/markdown`.

Each push to the `staging` branch publishes both packages as `X.Y.Z-next.N` under
the npm `next` tag. The workflow is `.github/workflows/release-next.yml`. It
publishes through npm trusted publishing, so it needs no token. Each package
has a trusted publisher on npmjs.com for this repo and workflow, with direct
publish allowed. Releases to `latest` are manual, from `main`.

`@zksecurity/zkao-sdk` and `@zksecurity/zkao-cli` are published to npm independently, both under the
public `@zksecurity` scope (`publishConfig.access` is already `public`). Use `bun
publish`, which rewrites the CLI's `workspace:*` dependency to the resolved
version (plain `npm publish` would ship the literal `workspace:*` and break
installs). Publish the SDK first so the CLI's dependency resolves:

```bash
bun run build
cd packages/sdk && bun publish
cd ../cli && bun publish
```

Bump the version in each package before publishing, then regenerate the
lockfile (`rm bun.lock && bun install`). `bun.lock` records each workspace
package's version, and neither `bun install` nor `bun install --force` refreshes
it after a bump: publishing against a stale lock ships a CLI that depends on the
PREVIOUS SDK version, which installs cleanly and then fails on any method the
new release added. Verify before publishing:

```bash
cd packages/cli && bun pm pack --destination /tmp
tar -xzOf /tmp/zksecurity-zkao-cli-*.tgz package/package.json | grep zkao-sdk
```
