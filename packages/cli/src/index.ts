import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Command, InvalidArgumentError } from "commander";
import {
  type ApiRequestMethod,
  type ContinuousFeatureId,
  type ContinuousTesting,
  type LaunchScanRequest,
  type ReportStatus,
  type ResolutionReason,
  type ResolutionStatus,
  type ScanBudgetRecommendationRequest,
  type ScopePathRule,
  type SetContinuousTestingRequest,
  type Severity,
  ZkaoApiError,
  ZkaoClient,
  ZkaoOrganizationClient,
  getPublicRepo,
  getPublicOrg,
  getPublicPerson,
  getPublicPackage,
  type PackageSignal,
  type PublicPackageRegistry,
  getTokenInfo,
  scorePackage,
  unlockPackageScores,
  getContributeBalance,
  removePackageScore,
} from "@zksecurity/zkao-sdk";
import {
  configPath,
  readContributorCredentials,
  resolveConfig,
  resolveOrganizationConfig,
  saveOrganizationCredentials,
  saveProjectCredentials,
  savedOrganizations,
  savedProjects,
  useOrganization,
  useProject,
  writeConfig,
} from "./config";
import {
  authenticateContributorWithSsh,
  loginContributorDevice,
  resolveOrAutoAuthContributor,
  resumeContributorDevice,
} from "./contribute-auth";
import {
  DEFAULT_LOGIN_SCOPES,
  ORGANIZATION_LOGIN_SCOPES,
  describeProject,
  login,
  resumeLogin,
} from "./login";
import { printUpdateNotice, refreshUpdateCache } from "./update-check";

// Resolved at runtime relative to the built dist/index.js, so the reported
// version can never drift from the published package.json.
const { version } = createRequire(import.meta.url)("../package.json") as {
  version: string;
};

const program = new Command();

program
  .name("zkao")
  .description("Control a zkao project from the command line.")
  .version(version)
  .option("--token <token>", "project or organization API token (or env ZKAO_API_TOKEN)")
  .option("--project <id>", "project id (or env ZKAO_PROJECT_ID)")
  .option("--json-errors", "print API error status, code, and message as JSON on stderr")
  .option("--base-url <url>", "API base URL, used verbatim (env: ZKAO_URL sets the environment)");

function out(data: unknown): void {
  console.log(JSON.stringify(data, null, 2));
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function failApi(error: ZkaoApiError): never {
  if (program.opts<{ jsonErrors?: boolean }>().jsonErrors) {
    console.error(JSON.stringify({
      error: {
        status: error.status,
        code: error.code,
        message: error.message,
        ...(error.minimumCredits === undefined ? {} : { minimumCredits: error.minimumCredits }),
        ...(error.retryAfterMs === undefined ? {} : { retryAfterMs: error.retryAfterMs }),
      },
    }));
    process.exit(1);
  }
  const retry = error.retryAfterMs === undefined ? "" : ` Retry after ${Math.ceil(error.retryAfterMs / 1000)}s.`;
  fail(`Error ${error.status} (${error.code}): ${error.message}${retry}`);
}

function globalConfig() {
  const g = program.opts<{ token?: string; project?: string; baseUrl?: string }>();
  return resolveConfig({ token: g.token, projectId: g.project, baseUrl: g.baseUrl });
}

function client(): ZkaoClient {
  const cfg = globalConfig();
  if (!cfg.token) {
    fail(
      cfg.projectId
        ? `No saved credentials for project ${cfg.projectId}. Run \`zkao login --project ${cfg.projectId}\`, or pass --token / set ZKAO_API_TOKEN.`
        : "No API token. Run `zkao login`, pass --token, or set ZKAO_API_TOKEN."
    );
  }
  if (!cfg.projectId) {
    fail(
      cfg.organizationId
        ? "No project chosen. `zkao projects list` shows the organization's projects. Pass --project <id>, or run `zkao config use <projectId>`."
        : "No project id. Pass --project, set ZKAO_PROJECT_ID, or run `zkao config set --project <id>`."
    );
  }
  return new ZkaoClient({ token: cfg.token, projectId: cfg.projectId, baseUrl: cfg.baseUrl });
}

async function run(fn: (c: ZkaoClient) => Promise<unknown>): Promise<void> {
  try {
    out(await fn(client()));
  } catch (err) {
    if (err instanceof ZkaoApiError) {
      failApi(err);
    }
    throw err;
  }
}

const NEEDS_ORGANIZATION_TOKEN =
  "This command needs an organization token. Run `zkao login --org` and approve the whole organization.";

/**
 * A client for the `/organizations/...` routes. The organization id comes from
 * the saved organization credential, or from the API when the token came from
 * a flag or the environment.
 */
async function organizationClient(): Promise<ZkaoOrganizationClient> {
  const g = program.opts<{ token?: string; project?: string; baseUrl?: string }>();
  const cfg = resolveOrganizationConfig({ token: g.token, projectId: g.project, baseUrl: g.baseUrl });
  if (!cfg.token) {
    fail(
      globalConfig().token
        ? `${NEEDS_ORGANIZATION_TOKEN} The saved token reaches one project only.`
        : "No organization token. Run `zkao login --org`, pass --token, or set ZKAO_API_TOKEN."
    );
  }
  let organizationId = cfg.organizationId;
  if (organizationId === undefined) {
    const info = await getTokenInfo({ token: cfg.token, baseUrl: cfg.baseUrl });
    if (info.kind !== "organization") {
      fail(
        `${NEEDS_ORGANIZATION_TOKEN} This token reaches one project only${info.project ? ` (${info.project.id})` : ""}.`
      );
    }
    organizationId = info.organization.id;
  }
  return new ZkaoOrganizationClient({ token: cfg.token, organizationId, baseUrl: cfg.baseUrl });
}

async function runOrganization(
  fn: (c: ZkaoOrganizationClient) => Promise<unknown>
): Promise<void> {
  try {
    out(await fn(await organizationClient()));
  } catch (err) {
    if (err instanceof ZkaoApiError) {
      failApi(err);
    }
    throw err;
  }
}

/** Read a `<file|->` argument: `-` means stdin, otherwise a file path. */
function readContentArg(source: string): string {
  try {
    return readFileSync(source === "-" ? 0 : source, "utf8");
  } catch (err) {
    fail(
      `Could not read ${source === "-" ? "stdin" : `"${source}"`}: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }
}

const collect = (value: string, prev: string[]): string[] => [...prev, value];
const toInt = (value: string): number => {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n)) {
    fail(`Expected an integer, got "${value}"`);
  }
  return n;
};

const positiveInteger = (value: string): number => {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) {
    throw new InvalidArgumentError("Expected a positive integer");
  }
  return n;
};

// --- login ----------------------------------------------------------------

program
  .command("login")
  .description(
    "Authorize this CLI by approving it in your browser (device flow)"
  )
  .option("--no-browser", "print the URL instead of opening a browser")
  .option(
    "--no-wait",
    "start the flow, print the URL/code, and exit; finish with --resume"
  )
  .option("--resume", "poll a login previously started with --no-wait")
  .option(
    "--scope <scopes...>",
    `scopes to request; the approver can change them (default: ${DEFAULT_LOGIN_SCOPES.join(" ")}; --org adds ${ORGANIZATION_LOGIN_SCOPES.join(" ")})`
  )
  .option(
    "--org [slugOrId]",
    "ask for one token that reaches every project of an organization; a slug or id preselects it"
  )
  .option(
    "--contributor",
    "sign in with GitHub for Contribute to Learn (no paid account or waitlist approval needed)"
  )
  .option(
    "--timeout <seconds>",
    "with --resume, wait up to this long for approval (default: poll once)",
    toInt
  )
  .action(
    async (opts: {
      browser?: boolean;
      wait?: boolean;
      resume?: boolean;
      timeout?: number;
      scope?: string[];
      org?: true | string;
      contributor?: boolean;
    }) => {
      const g = program.opts<{
        token?: string;
        project?: string;
        baseUrl?: string;
      }>();
      if (opts.contributor) {
        try {
          if (opts.resume) {
            await resumeContributorDevice({
              timeoutMs: opts.timeout ? opts.timeout * 1000 : undefined,
            });
            return;
          }
          await loginContributorDevice({
            baseUrl: g.baseUrl,
            noBrowser: opts.browser === false,
            wait: opts.wait !== false,
            timeoutMs: opts.timeout ? opts.timeout * 1000 : undefined,
          });
          return;
        } catch (err) {
          fail(err instanceof Error ? err.message : String(err));
        }
      }
      if (opts.resume) {
        await resumeLogin({ timeout: opts.timeout });
        return;
      }
      await login({
        token: g.token,
        project: g.project,
        baseUrl: g.baseUrl,
        noBrowser: opts.browser === false,
        scopes: opts.scope,
        organization: opts.org,
        wait: opts.wait !== false,
      });
    }
  );

program
  .command("whoami")
  .description("Show which project or organization the current token belongs to")
  .action(async () => {
    const cfg = globalConfig();
    if (!cfg.token) {
      fail("No API token. Run `zkao login`, pass --token, or set ZKAO_API_TOKEN.");
    }
    try {
      const info = await getTokenInfo({ token: cfg.token, baseUrl: cfg.baseUrl });
      // An organization token has no project of its own: nothing to compare.
      if (info.project && cfg.projectId && cfg.projectId !== info.project.id) {
        console.error(
          `zkao: this token belongs to project ${info.project.id}, not the configured ${cfg.projectId}.`
        );
      }
      out(info);
    } catch (err) {
      if (err instanceof ZkaoApiError) {
        failApi(err);
      }
      throw err;
    }
  });

// --- config ---------------------------------------------------------------

const config = program.command("config").description("Manage stored credentials");
config
  .command("set")
  .description(`Persist settings to ${configPath()}`)
  .option("--token <token>", "project or organization API token")
  .option("--project <id>", "project id")
  .option("--base-url <url>", "API base URL")
  .action(async (opts: { token?: string; project?: string; baseUrl?: string }) => {
    // The same flags exist at the program level, and commander resolves them
    // there even when they appear after `config set` — merge both scopes.
    const g = program.opts<{ token?: string; project?: string; baseUrl?: string }>();
    const update = {
      token: opts.token ?? g.token,
      projectId: opts.project ?? g.project,
      baseUrl: opts.baseUrl ?? g.baseUrl,
    };
    if (update.token === undefined && update.projectId === undefined && update.baseUrl === undefined) {
      fail("Nothing to save. Pass --token, --project, or --base-url.");
    }
    const isOrganizationToken = update.token?.startsWith("zkao_org_") ?? false;
    if (update.token !== undefined && (update.projectId === undefined || isOrganizationToken)) {
      // Ask the API what the token belongs to, and save it there: a project
      // token under its project, an organization token under its organization.
      const baseUrl = resolveConfig({ baseUrl: update.baseUrl }).baseUrl;
      try {
        const info = await getTokenInfo({ token: update.token, baseUrl });
        if (info.kind === "organization") {
          const { id, slug, name } = info.organization;
          saveOrganizationCredentials(id, { token: update.token, baseUrl, name, slug });
          if (update.projectId !== undefined) {
            useProject(update.projectId);
          }
          console.log(
            `Saved to ${configPath()}. Active organization: "${name}" (${id})${update.projectId === undefined ? "" : `. Active project: ${update.projectId}`}`
          );
          return;
        }
        if (info.project && update.projectId === undefined) {
          const names = {
            name: info.project.name,
            organization: info.project.organization.name,
          };
          saveProjectCredentials(info.project.id, { token: update.token, baseUrl, ...names });
          console.log(
            `Saved to ${configPath()}. Active project: ${describeProject(info.project.id, names)}`
          );
          return;
        }
      } catch (err) {
        console.error(
          `zkao: could not look up what the token belongs to (${err instanceof Error ? err.message : String(err)}); saving it as given.`
        );
      }
    }
    writeConfig(update);
    console.log(`Saved to ${configPath()}`);
  });
config
  .command("show")
  .description("Show the resolved settings (token masked)")
  .action(() => {
    const cfg = resolveConfig({});
    const { activeProjectId, projects } = savedProjects();
    const { activeOrganizationId, organizations } = savedOrganizations();
    out({
      token: cfg.token ? `${cfg.token.slice(0, 14)}…` : null,
      projectId: cfg.projectId ?? null,
      baseUrl: cfg.baseUrl ?? "https://zkao.io/api/v1 (default)",
      savedProjects: Object.entries(projects).map(([id, saved]) => ({
        projectId: id,
        name: saved.name ?? null,
        organization: saved.organization ?? null,
        baseUrl: saved.baseUrl ?? "https://zkao.io/api/v1 (default)",
        active: id === activeProjectId,
      })),
      savedOrganizations: Object.entries(organizations).map(([id, saved]) => ({
        organizationId: id,
        name: saved.name ?? null,
        slug: saved.slug ?? null,
        baseUrl: saved.baseUrl ?? "https://zkao.io/api/v1 (default)",
        active: id === activeOrganizationId,
      })),
    });
  });
config
  .command("use <projectId>")
  .description(
    "Switch the active project: to its saved token, or to any project of the active organization"
  )
  .action((projectId: string) => {
    try {
      const used = useProject(projectId);
      console.log(
        "project" in used
          ? `Active project: ${describeProject(projectId, used.project)}`
          : `Active project: ${projectId}, reached with the organization token${used.organization.name ? ` of "${used.organization.name}"` : ""}`
      );
    } catch (err) {
      fail(err instanceof Error ? err.message : String(err));
    }
  });
config
  .command("use-org <organization>")
  .description("Switch the active organization to a saved one, by id or slug")
  .action((organization: string) => {
    try {
      const { organizationId, saved } = useOrganization(organization);
      console.log(
        `Active organization: ${saved.name ? `"${saved.name}" (${organizationId})` : organizationId}`
      );
    } catch (err) {
      fail(err instanceof Error ? err.message : String(err));
    }
  });

// --- projects -------------------------------------------------------------

const projects = program
  .command("projects")
  .description("List, create, and rename the organization's projects (organization token)");
projects
  .command("list")
  .description("List the organization's projects")
  .option("--page <n>", "page number", toInt)
  .option("--limit <n>", "page size (max 100)", toInt)
  .action((opts: { page?: number; limit?: number }) =>
    runOrganization((c) => c.listProjects({ page: opts.page, limit: opts.limit }))
  );
projects
  .command("create <name>")
  .description("Create a project (projects:write scope)")
  .option("--description <text>", "what the project is for")
  .action((name: string, opts: { description?: string }) =>
    runOrganization((c) => c.createProject(name, opts.description))
  );
projects
  .command("rename <projectId> <name>")
  .description("Rename a project (projects:write scope)")
  .option("--description <text>", "also replace the description")
  .action((projectId: string, name: string, opts: { description?: string }) =>
    runOrganization((c) =>
      c.updateProject(projectId, {
        name,
        ...(opts.description === undefined ? {} : { description: opts.description }),
      })
    )
  );

const publicCmd = program
  .command("public")
  .description("Read public pages without a token");

publicCmd
  .command("repo <host/owner/repo>")
  .description("Show a repository's public page (host: github)")
  .action(async (slug: string) => {
    const [host, owner, repo, ...rest] = slug.split("/");
    if (host !== "github" || !owner || !repo || rest.length > 0) {
      fail(`Expected github/<owner>/<repo>, got "${slug}".`);
    }
    out(await getPublicRepo({ host, owner, repo, baseUrl: globalConfig().baseUrl }));
  });

publicCmd
  .command("org <slug>")
  .description("Show an organization's public page")
  .action(async (slug: string) => {
    if (!slug || slug.includes("/")) {
      fail(`Expected an organization slug without slashes, got "${slug}".`);
    }
    out(await getPublicOrg({ slug, baseUrl: globalConfig().baseUrl }));
  });

publicCmd
  .command("person <username>")
  .description("Show a person's public page")
  .action(async (username: string) => {
    const clean = username.startsWith("@") ? username.slice(1) : username;
    if (!clean || clean.includes("/")) {
      fail(`Expected a username without slashes, got "${username}".`);
    }
    out(await getPublicPerson({ username: clean, baseUrl: globalConfig().baseUrl }));
  });

const CLI_REGISTRIES = new Set<PublicPackageRegistry>([
  "npm",
  "crates.io",
  "go",
  "pypi",
]);

function parseCliPackageRef(
  rawRegistry: string,
  name: string
): { registry: PublicPackageRegistry; name: string } {
  const registry = rawRegistry.toLowerCase() as PublicPackageRegistry;
  if (!CLI_REGISTRIES.has(registry)) {
    fail(`Expected registry npm, crates.io, go, or pypi, got "${rawRegistry}".`);
  }
  const segments = name.split("/");
  if (!name || segments.some((part) => !part || part === "." || part === "..")) {
    fail(`Expected a valid package name, got "${name}".`);
  }
  return { registry, name };
}

async function runTokenOnly(
  fn: (auth: { token: string; baseUrl?: string }) => Promise<unknown>
): Promise<void> {
  const cfg = globalConfig();
  if (!cfg.token) {
    fail("No API token. Run `zkao login --scope read packages:score`, pass --token, or set ZKAO_API_TOKEN.");
  }
  try {
    out(await fn({ token: cfg.token, baseUrl: cfg.baseUrl }));
  } catch (err) {
    if (err instanceof ZkaoApiError) {
      failApi(err);
    }
    throw err;
  }
}

function collectOption(value: string, previous: string[]): string[] {
  return [...previous, value];
}

function parseSignalFlag(raw: string): PackageSignal {
  // Format: "<polarity>:<label>:<detail>" or "<polarity>:<label>:<detail>|<evidence>"
  const firstColon = raw.indexOf(":");
  const secondColon = firstColon >= 0 ? raw.indexOf(":", firstColon + 1) : -1;
  if (firstColon < 0 || secondColon < 0) {
    fail(
      `Invalid --signal "${raw}". Expected "<positive|negative|neutral>:<label>:<detail>" (optional "|<evidence>").`
    );
  }
  const polarity = raw.slice(0, firstColon).trim().toLowerCase();
  if (polarity !== "positive" && polarity !== "negative" && polarity !== "neutral") {
    fail(
      `Invalid signal polarity "${polarity}" in "${raw}". Expected positive, negative, or neutral.`
    );
  }
  const label = raw.slice(firstColon + 1, secondColon).trim();
  const rest = raw.slice(secondColon + 1);
  const pipeIndex = rest.indexOf("|");
  const detail = (pipeIndex >= 0 ? rest.slice(0, pipeIndex) : rest).trim();
  const evidence = pipeIndex >= 0 ? rest.slice(pipeIndex + 1).trim() || null : null;
  if (!label || !detail) {
    fail(`Signal "${raw}" must include both a label and detail.`);
  }
  return {
    polarity,
    label,
    detail,
    ...(evidence ? { evidence } : {}),
  };
}

function parseCliSignals(opts: {
  signal?: string[];
  signalsJson?: string;
  signalsFile?: string;
}): PackageSignal[] {
  let signals: PackageSignal[] = [];
  if (opts.signalsJson || opts.signalsFile) {
    const text = opts.signalsFile
      ? opts.signalsFile === "-"
        ? readFileSync(0, "utf8")
        : readFileSync(opts.signalsFile, "utf8")
      : (opts.signalsJson ?? "");
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      fail("Signals JSON must be valid JSON array.");
    }
    if (!Array.isArray(parsed)) {
      fail("Signals JSON must be an array of { polarity, label, detail, evidence? }.");
    }
    signals = parsed as PackageSignal[];
  }
  if (opts.signal && opts.signal.length > 0) {
    signals = [...signals, ...opts.signal.map(parseSignalFlag)];
  }
  if (signals.length < 2 || signals.length > 10) {
    fail(
      `Provide 2 to 10 signals per package (got ${signals.length}). Use repeatable --signal "positive:Label:Detail" or --signals-json / --signals-file.`
    );
  }
  return signals;
}

function optionalPackageReadToken(): { token?: string; baseUrl?: string } {
  const cfg = globalConfig();
  const contrib = readContributorCredentials(cfg.baseUrl);
  const token =
    program.opts<{ token?: string }>().token ??
    process.env.ZKAO_API_TOKEN ??
    contrib?.token ??
    cfg.token;
  return { ...(token ? { token } : {}), baseUrl: cfg.baseUrl };
}

async function ensurePackageIndexed(
  ref: { registry: PublicPackageRegistry; name: string },
  auth: { token?: string; baseUrl?: string }
): Promise<void> {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await getPublicPackage({ ...ref, ...auth });
      return;
    } catch (err) {
      if (err instanceof ZkaoApiError && err.code === "lookup_pending") {
        const waitMs = Math.min(Math.max(err.retryAfterMs ?? 3000, 1000), 10_000);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }
      throw err;
    }
  }
}

function maybePrintRegistrationNudge(input: {
  registered?: boolean;
  registrationUrl?: string | null;
  githubLogin?: string;
}): void {
  if (input.registered === false) {
    const handle = input.githubLogin ? ` (@${input.githubLogin})` : "";
    const urlPart = input.registrationUrl ? ` or open ${input.registrationUrl}` : "";
    console.error(
      `zkao: saved under your GitHub identity${handle}. Want to register a full zkao account to keep your profile on the web and access hosted scans? Run \`zkao login --contributor\`${urlPart}.`
    );
  }
}

async function resolveContributeCommandAuth(opts: {
  asOrg?: boolean;
  githubLogin?: string;
  key?: string;
}): Promise<{ token: string; baseUrl?: string }> {
  const cfg = globalConfig();
  const explicitToken =
    program.opts<{ token?: string }>().token ?? process.env.ZKAO_API_TOKEN;
  if (opts.asOrg) {
    if (!cfg.token) {
      fail(
        "No organization/project API token. Run `zkao login --scope read packages:score`, pass --token, or omit --as-org to use your GitHub account."
      );
    }
    return { token: cfg.token, baseUrl: cfg.baseUrl };
  }
  try {
    const resolved = await resolveOrAutoAuthContributor({
      explicitToken,
      baseUrl: cfg.baseUrl,
      githubLogin: opts.githubLogin,
      keyPath: opts.key,
    });
    if (resolved.autoAuthNotice) {
      console.error(`zkao: ${resolved.autoAuthNotice}`);
    }
    return { token: resolved.token, baseUrl: resolved.baseUrl };
  } catch (err) {
    // Fall back to a saved project/org token if one exists and SSH auth wasn't available.
    if (cfg.token) {
      return { token: cfg.token, baseUrl: cfg.baseUrl };
    }
    fail(err instanceof Error ? err.message : String(err));
  }
}

publicCmd
  .command("package <registry> <name>")
  .description("Show a package's public page (registry: npm, crates.io, go, pypi)")
  .option("--auth", "send your contributor or API token to include unlocked community signals")
  .action(async (rawRegistry: string, name: string, opts: { auth?: boolean }) => {
    const ref = parseCliPackageRef(rawRegistry, name);
    try {
      const readOpts = opts.auth
        ? optionalPackageReadToken()
        : { baseUrl: globalConfig().baseUrl };
      out(await getPublicPackage({ ...ref, ...readOpts }));
    } catch (err) {
      if (err instanceof ZkaoApiError) {
        failApi(err);
      }
      throw err;
    }
  });

const packagesCmd = program
  .command("packages")
  .description("Read public package pages and contribute or unlock community signals");

packagesCmd
  .command("get <registry> <name>")
  .description("Show a package's public page (uses saved contributor/API token when present)")
  .action(async (rawRegistry: string, name: string) => {
    const ref = parseCliPackageRef(rawRegistry, name);
    try {
      out(await getPublicPackage({ ...ref, ...optionalPackageReadToken() }));
    } catch (err) {
      if (err instanceof ZkaoApiError) {
        failApi(err);
      }
      throw err;
    }
  });

packagesCmd
  .command("score <registry> <name>")
  .description(
    "Contribute a score (1-5) and 2-10 structured signals for a package (alias of `zkao contribute score`)"
  )
  .requiredOption("--score <1-5>", "integer score from 1 (avoid) to 5 (solid)")
  .requiredOption("--reason <text>", "short explanation of your assessment")
  .option(
    "--signal <polarity:label:detail[|evidence]>",
    "structured trustworthiness signal (repeat 2 to 10 times)",
    collectOption,
    []
  )
  .option("--signals-json <json>", "JSON array of 2 to 10 signal objects")
  .option("--signals-file <file|->", "read signals JSON array from file or stdin (-)")
  .option("--package-version <version>", "optional package version assessed")
  .option("--as-org", "post under your listed zkao organization token instead of GitHub")
  .option("--github-login <login>", "GitHub username for zero-click SSH auth")
  .option("--key <path>", "SSH private key path for SSH auth")
  .action(
    async (
      rawRegistry: string,
      name: string,
      opts: {
        score: string;
        reason: string;
        signal?: string[];
        signalsJson?: string;
        signalsFile?: string;
        packageVersion?: string;
        asOrg?: boolean;
        githubLogin?: string;
        key?: string;
      }
    ) => {
      const ref = parseCliPackageRef(rawRegistry, name);
      const score = Number(opts.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        fail(`Expected --score to be an integer from 1 to 5, got "${opts.score}".`);
      }
      const signals = parseCliSignals(opts);
      const auth = await resolveContributeCommandAuth(opts);
      try {
        await ensurePackageIndexed(ref, auth);
        const result = await scorePackage({
          ...auth,
          ...ref,
          score,
          reason: opts.reason,
          signals,
          ...(opts.packageVersion !== undefined
            ? { version: opts.packageVersion }
            : {}),
        });
        maybePrintRegistrationNudge({
          registered: result.registered,
          registrationUrl: result.registrationUrl,
          githubLogin:
            result.score.contributor.kind === "github"
              ? result.score.contributor.login
              : undefined,
        });
        out(result);
      } catch (err) {
        if (err instanceof ZkaoApiError) {
          failApi(err);
        }
        throw err;
      }
    }
  );

packagesCmd
  .command("unscore <registry> <name>")
  .description("Remove your current public score for a package")
  .option("--as-org", "remove your organization's score instead of your GitHub score")
  .action(async (rawRegistry: string, name: string, opts: { asOrg?: boolean }) => {
    const ref = parseCliPackageRef(rawRegistry, name);
    const auth = await resolveContributeCommandAuth(opts);
    try {
      out(await removePackageScore({ ...auth, ...ref }));
    } catch (err) {
      if (err instanceof ZkaoApiError) {
        failApi(err);
      }
      throw err;
    }
  });

// --- contribute (Contribute to Learn) -------------------------------------

const contributeCmd = program
  .command("contribute")
  .description("Contribute dependency trustworthiness signals and unlock community signals");

contributeCmd
  .command("auth")
  .description("Authenticate for Contribute to Learn with your local GitHub SSH key")
  .option("--github-login <login>", "GitHub username (auto-detected via ssh/gh/git if omitted)")
  .option("--key <path>", "SSH private key path (prefers ssh-agent keys if omitted)")
  .action(async (opts: { githubLogin?: string; key?: string }) => {
    const cfg = globalConfig();
    const res = await authenticateContributorWithSsh({
      baseUrl: cfg.baseUrl,
      githubLogin: opts.githubLogin,
      keyPath: opts.key,
    });
    if (!res.ok) {
      fail(res.reason);
    }
    maybePrintRegistrationNudge({
      registered: res.auth.contributor.registered,
      registrationUrl: res.auth.registrationUrl,
      githubLogin: res.auth.contributor.githubLogin,
    });
    out({
      contributor: res.auth.contributor,
      pointsBalance: res.auth.pointsBalance,
      expiresAt: res.auth.expiresAt,
      registrationUrl: res.auth.registrationUrl,
    });
  });

contributeCmd
  .command("balance")
  .description("Show your contribute-to-learn points balance and contribution counts")
  .option("--as-org", "check your organization's points balance instead of GitHub")
  .option("--github-login <login>", "GitHub username for zero-click SSH auth")
  .action(async (opts: { asOrg?: boolean; githubLogin?: string }) => {
    const auth = await resolveContributeCommandAuth(opts);
    try {
      const result = await getContributeBalance(auth);
      maybePrintRegistrationNudge({
        registered: result.registered,
        registrationUrl: result.registrationUrl,
        githubLogin:
          result.actor.kind === "github" ? result.actor.login : undefined,
      });
      out(result);
    } catch (err) {
      if (err instanceof ZkaoApiError) {
        failApi(err);
      }
      throw err;
    }
  });

contributeCmd
  .command("score <registry> <name>")
  .description(
    "Contribute a score (1-5) and 2-10 structured signals (+1 flat point + instant unlock)"
  )
  .requiredOption("--score <1-5>", "integer score from 1 (avoid) to 5 (solid)")
  .requiredOption("--reason <text>", "short summary of your assessment")
  .option(
    "--signal <polarity:label:detail[|evidence]>",
    "structured trustworthiness signal (repeat 2 to 10 times)",
    collectOption,
    []
  )
  .option("--signals-json <json>", "JSON array of 2 to 10 signal objects")
  .option("--signals-file <file|->", "read signals JSON array from file or stdin (-)")
  .option("--package-version <version>", "optional package version assessed")
  .option("--as-org", "post under your listed zkao organization token instead of GitHub")
  .option("--github-login <login>", "GitHub username for zero-click SSH auth")
  .option("--key <path>", "SSH private key path for SSH auth")
  .action(
    async (
      rawRegistry: string,
      name: string,
      opts: {
        score: string;
        reason: string;
        signal?: string[];
        signalsJson?: string;
        signalsFile?: string;
        packageVersion?: string;
        asOrg?: boolean;
        githubLogin?: string;
        key?: string;
      }
    ) => {
      const ref = parseCliPackageRef(rawRegistry, name);
      const score = Number(opts.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        fail(`Expected --score to be an integer from 1 to 5, got "${opts.score}".`);
      }
      const signals = parseCliSignals(opts);
      const auth = await resolveContributeCommandAuth(opts);
      try {
        await ensurePackageIndexed(ref, auth);
        const result = await scorePackage({
          ...auth,
          ...ref,
          score,
          reason: opts.reason,
          signals,
          ...(opts.packageVersion !== undefined
            ? { version: opts.packageVersion }
            : {}),
        });
        maybePrintRegistrationNudge({
          registered: result.registered,
          registrationUrl: result.registrationUrl,
          githubLogin:
            result.score.contributor.kind === "github"
              ? result.score.contributor.login
              : undefined,
        });
        out(result);
      } catch (err) {
        if (err instanceof ZkaoApiError) {
          failApi(err);
        }
        throw err;
      }
    }
  );

contributeCmd
  .command("read <registry> <name>")
  .description("Read a package page authenticated to see unlocked community signals")
  .option("--as-org", "use your organization's token instead of GitHub")
  .option("--github-login <login>", "GitHub username for zero-click SSH auth")
  .action(
    async (
      rawRegistry: string,
      name: string,
      opts: { asOrg?: boolean; githubLogin?: string }
    ) => {
      const ref = parseCliPackageRef(rawRegistry, name);
      const auth = await resolveContributeCommandAuth(opts);
      try {
        out(await getPublicPackage({ ...ref, ...auth }));
      } catch (err) {
        if (err instanceof ZkaoApiError) {
          failApi(err);
        }
        throw err;
      }
    }
  );

contributeCmd
  .command("unlock <registry> <name>")
  .description("Spend 1 earned point to unlock community signals for a package")
  .option("--as-org", "spend from your organization's points balance instead of GitHub")
  .option("--github-login <login>", "GitHub username for zero-click SSH auth")
  .action(
    async (
      rawRegistry: string,
      name: string,
      opts: { asOrg?: boolean; githubLogin?: string }
    ) => {
      const ref = parseCliPackageRef(rawRegistry, name);
      const auth = await resolveContributeCommandAuth(opts);
      try {
        await ensurePackageIndexed(ref, auth);
        out(await unlockPackageScores({ ...auth, ...ref }));
      } catch (err) {
        if (err instanceof ZkaoApiError) {
          failApi(err);
        }
        throw err;
      }
    }
  );

// --- repos ----------------------------------------------------------------

const repos = program
  .command("repos")
  .description("List repositories in the project")
  .action(() => run((c) => c.listRepositories()));
repos
  .command("add <owner/name>")
  .description(
    "Connect a GitHub repository to the project (organization token, repositories:write scope)"
  )
  .action((slug: string) => {
    const [owner, name, ...rest] = slug.split("/");
    if (!owner || !name || rest.length > 0) {
      fail(`Expected <owner>/<name>, got "${slug}".`);
    }
    const projectId = globalConfig().projectId;
    if (!projectId) {
      fail("No project id. Pass --project <id>, or run `zkao config use <projectId>`.");
    }
    return runOrganization((c) => c.connectRepository(projectId, { owner, name }));
  });
repos
  .command("move <repositoryId>")
  .description(
    "Move a repository to another project of the organization (organization token, repositories:write scope)"
  )
  .requiredOption("--to <projectId>", "the project the repository joins")
  .action((repositoryId: string, opts: { to: string }) =>
    runOrganization((c) => c.moveRepository(repositoryId, opts.to))
  );

program
  .command("repos:wait <repositoryId>")
  .description("Wait until a repository is ready to scan")
  .option("--timeout <ms>", "give up after this long", toInt)
  .action((repositoryId: string, opts: { timeout?: number }) =>
    run((c) =>
      c.waitForRepositoryReady(repositoryId, {
        ...(opts.timeout !== undefined ? { timeoutMs: opts.timeout } : {}),
      })
    )
  );

// --- guidance --------------------------------------------------------------

type GuidanceWriteOptions = { force?: boolean; ifContentHash?: string };

/** What `guidance get` prints as `contentHash`: the SHA-256 of the content, "" for none. */
const contentHash = (content: string | null) =>
  createHash("sha256").update(content ?? "").digest("hex");

function contentHashArg(value: string): string {
  if (!/^[0-9a-f]{64}$/i.test(value)) {
    throw new InvalidArgumentError("Expected the contentHash that `zkao guidance get` printed.");
  }
  return value.toLowerCase();
}

function checkGuidanceWriteOptions(opts: GuidanceWriteOptions): void {
  if (opts.force && opts.ifContentHash !== undefined) {
    fail("Choose either --force or --if-content-hash.");
  }
}

/**
 * Without --force, the write is a compare-and-set against a read made here.
 * --if-content-hash stretches the check back to the caller's own earlier read.
 */
async function writeGuidance(
  c: ZkaoClient,
  repoId: string,
  content: string | null,
  opts: GuidanceWriteOptions
) {
  if (opts.force) {
    return c.setRepositoryGuidance(repoId, content);
  }
  const current = await c.getRepositoryGuidance(repoId);
  if (opts.ifContentHash !== undefined && contentHash(current.content) !== opts.ifContentHash) {
    throw new ZkaoApiError(
      409,
      "conflict",
      `The guidance changed since you read it. Run \`zkao guidance get ${repoId}\`, merge your change into the new content, and retry with its contentHash.`
    );
  }
  return c.setRepositoryGuidance(repoId, content, { expectedContent: current.content });
}

const guidance = program
  .command("guidance")
  .description("Read and update a repository's guidance");
guidance
  .command("get <repoId>")
  .description("Show a repository's configured guidance and its contentHash")
  .action((repoId: string) =>
    run(async (c) => {
      const current = await c.getRepositoryGuidance(repoId);
      return { ...current, contentHash: contentHash(current.content) };
    })
  );
guidance
  .command("set <repoId> <file|->")
  .description("Set a repository's guidance from a file (or - for stdin)")
  .option(
    "--if-content-hash <contentHash>",
    "refuse if the guidance changed since `zkao guidance get` printed this contentHash",
    contentHashArg
  )
  .option("--force", "overwrite without checking for a concurrent change")
  .action((repoId: string, source: string, opts: GuidanceWriteOptions) => {
    checkGuidanceWriteOptions(opts);
    const content = readContentArg(source);
    return run((c) => writeGuidance(c, repoId, content, opts));
  });
guidance
  .command("clear <repoId>")
  .description("Remove a repository's guidance")
  .option(
    "--if-content-hash <contentHash>",
    "refuse if the guidance changed since `zkao guidance get` printed this contentHash",
    contentHashArg
  )
  .option("--force", "clear without checking for a concurrent change")
  .action((repoId: string, opts: GuidanceWriteOptions) => {
    checkGuidanceWriteOptions(opts);
    return run((c) => writeGuidance(c, repoId, null, opts));
  });

// --- areas -----------------------------------------------------------------

const areas = program
  .command("areas")
  .description("List and manage a repository's audit areas");
areas
  .command("list <repoId>")
  .description("Show the subsystems a scan can be scoped to")
  .option("--branch <branch>", "read sizes from this branch's map")
  .action((repoId: string, opts: { branch?: string }) =>
    run((c) =>
      c.listAuditAreas(repoId, {
        ...(opts.branch === undefined ? {} : { branch: opts.branch }),
      })
    )
  );
areas
  .command("add <repoId> <name>")
  .description("Add a custom audit area")
  .option("--description <text>", "what this part of the code does")
  .action((repoId: string, name: string, opts: { description?: string }) =>
    run((c) => c.createAuditArea(repoId, name, opts.description ?? null))
  );
areas
  .command("rm <repoId> <areaKey>")
  .description("Delete a custom audit area")
  .action((repoId: string, areaKey: string) =>
    run((c) => c.deleteAuditArea(repoId, areaKey))
  );

// --- continuous testing ---------------------------------------------------

/** A whole number of credits. */
const toCredits = (value: string): number => {
  const credits = Number(value);
  if (!Number.isInteger(credits) || credits <= 0) {
    throw new InvalidArgumentError("Expected a whole number of credits.");
  }
  return credits;
};

type ContinuousOptions = {
  branch?: string;
  budget?: number;
  area: string[];
  wholeRepo?: boolean;
  enableAnalysis: ContinuousFeatureId[];
  onlyAnalysis: ContinuousFeatureId[];
};

/** Prints a schedule, and its warnings on stderr where a person sees them. */
function continuousResult(result: ContinuousTesting): ContinuousTesting {
  // Servers before warnings existed omit the field.
  for (const warning of result.warnings ?? []) {
    console.error(`Warning: ${warning.message}`);
  }
  return result;
}

/** The schedule fields a command line sets, leaving the rest as they are. */
function continuousChanges(
  opts: ContinuousOptions
): Omit<SetContinuousTestingRequest, "enabled"> {
  if (opts.wholeRepo && opts.area.length > 0) {
    fail("Pass --area or --whole-repo, not both.");
  }
  if (opts.enableAnalysis.length && opts.onlyAnalysis.length) {
    fail("Choose either --enable-analysis or --only-analysis.");
  }
  return {
    ...(opts.branch === undefined ? {} : { branch: opts.branch }),
    ...(opts.budget === undefined ? {} : { monthlyBudgetCredits: opts.budget }),
    ...(opts.wholeRepo ? { areaKeys: [] } : {}),
    ...(opts.area.length > 0 ? { areaKeys: opts.area } : {}),
    ...(opts.enableAnalysis.length > 0 ? { enableFeatures: opts.enableAnalysis } : {}),
    ...(opts.onlyAnalysis.length > 0 ? { enabledFeatures: opts.onlyAnalysis } : {}),
  };
}

const continuous = program
  .command("continuous")
  .description(
    "Manage a branch's Continuous Security analyses, schedule and monthly budget"
  );
continuous
  .command("get <repoId>")
  .description(
    "Show available and enabled analyses, the schedule, this month's spend and budget limits"
  )
  .option("--branch <branch>", "the scheduled branch (default: the repository's default branch)")
  .action((repoId: string, opts: { branch?: string }) =>
    run(async (c) =>
      continuousResult(
        await c.getContinuousTesting(repoId, {
          ...(opts.branch === undefined ? {} : { branch: opts.branch }),
        })
      )
    )
  );
for (const [name, description, enabled] of [
  [
    "on",
    "Turn it on or resume it. A new schedule starts at the default monthly budget unless --budget is given",
    true,
  ],
  [
    "set",
    "Update the analyses, monthly budget or audit areas of a branch's schedule",
    undefined,
  ],
] as const) {
  continuous
    .command(`${name} <repoId>`)
    .description(description)
    .option("--branch <branch>", "the scheduled branch")
    .option(
      "--budget <credits>",
      "monthly budget in credits; sets the interval from weekly to twice daily",
      toCredits
    )
    .option(
      "--area <key>",
      "audit area to rotate through, one per run (repeatable; see `zkao areas list`)",
      collect,
      []
    )
    .option("--whole-repo", "scan the whole repository every run")
    .option(
      "--enable-analysis <id>",
      "add an analysis to the current selection (repeatable). See availableFeatures in continuous get",
      collect,
      []
    )
    .option(
      "--only-analysis <id>",
      "replace the selection with the analyses named by this option (repeatable)",
      collect,
      []
    )
    .action((repoId: string, opts: ContinuousOptions) =>
      run(async (c) =>
        continuousResult(
          await c.setContinuousTesting(repoId, {
            ...(enabled === undefined ? {} : { enabled }),
            ...continuousChanges(opts),
          })
        )
      )
    );
}
continuous
  .command("give <repoId>")
  .description(
    "Give zkao credits on a branch, spent right away and never repeated. Starts Continuous Security on a branch with no schedule"
  )
  .requiredOption("--credits <credits>", "credits to give", toCredits)
  .option("--branch <branch>", "the branch (default: the repository's default branch)")
  .option("--resume", "resume a paused schedule with these credits")
  .option(
    "--area <key>",
    "audit area to rotate through, one per run (repeatable; see `zkao areas list`)",
    collect,
    []
  )
  .option("--whole-repo", "scan the whole repository every run")
  .option(
    "--enable-analysis <id>",
    "add an analysis to the current selection (repeatable). See availableFeatures in continuous get",
    collect,
    []
  )
  .option(
    "--only-analysis <id>",
    "replace the selection with the analyses named by this option (repeatable)",
    collect,
    []
  )
  .action((repoId: string, opts: ContinuousOptions & { credits: number; resume?: boolean }) =>
    run(async (c) =>
      continuousResult(
        await c.giveContinuousCredits(repoId, {
          ...continuousChanges(opts),
          credits: opts.credits,
          ...(opts.resume ? { enabled: true as const } : {}),
        })
      )
    )
  );
continuous
  .command("off <repoId>")
  .description("Pause it. The schedule and its settings are kept")
  .option("--branch <branch>", "the scheduled branch")
  .action((repoId: string, opts: { branch?: string }) =>
    run((c) =>
      c.setContinuousTesting(repoId, {
        enabled: false,
        ...(opts.branch === undefined ? {} : { branch: opts.branch }),
      })
    )
  );
continuous
  .command("prepare <repoId>")
  .description(
    "Plan the next analysis without running it, as \"Prepare next analysis\" does. Spends no credits"
  )
  .option("--branch <branch>", "the branch (default: the scheduled branch)")
  .action((repoId: string, opts: { branch?: string }) =>
    run(async (c) =>
      c.prepareContinuousTesting(
        repoId,
        opts.branch ?? (await c.getContinuousTesting(repoId)).branch
      )
    )
  );
continuous
  .command("rm <repoId>")
  .description("Remove the schedule. Scans it already ran are kept")
  .option("--branch <branch>", "the scheduled branch")
  .action((repoId: string, opts: { branch?: string }) =>
    run((c) =>
      c.removeContinuousTesting(repoId, {
        ...(opts.branch === undefined ? {} : { branch: opts.branch }),
      })
    )
  );

// --- scans ----------------------------------------------------------------

const scans = program.command("scans").description("Launch, list, and poll scans");
scans
  .command("list")
  .option("--page <n>", "page number", toInt)
  .option("--limit <n>", "page size (max 100)", toInt)
  .action((opts: { page?: number; limit?: number }) =>
    run((c) => c.listScans({ page: opts.page, limit: opts.limit }))
  );
scans
  .command("get <scanId>")
  .description("Get a scan's status and detail")
  .action((scanId: string) => run((c) => c.getScan(scanId)));
scans
  .command("wait <scanId>")
  .description("Poll a scan until it finishes (honors server backoff)")
  .option("--timeout <seconds>", "give up after this long", toInt)
  .action((scanId: string, opts: { timeout?: number }) => {
    const controller = new AbortController();
    const onSigint = () => controller.abort(new Error("Interrupted"));
    process.once("SIGINT", onSigint);
    return run((c) =>
      c
        .waitForScan(scanId, {
          timeoutMs: opts.timeout ? opts.timeout * 1000 : undefined,
          signal: controller.signal,
          onPoll: (scan) =>
            console.error(`  scan ${scan.id}: ${scan.status}`),
        })
        .finally(() => process.removeListener("SIGINT", onSigint))
    );
  });
function buildScopePathRules(opts: {
  includeDir: string[];
  includeFile: string[];
  excludeDir: string[];
  excludeFile: string[];
}): ScopePathRule[] | undefined {
  const rules: ScopePathRule[] = [
    ...opts.includeDir.map((path) => ({ path, directory: true, included: true })),
    ...opts.includeFile.map((path) => ({
      path,
      directory: false,
      included: true,
    })),
    ...opts.excludeDir.map((path) => ({
      path,
      directory: true,
      included: false,
    })),
    ...opts.excludeFile.map((path) => ({
      path,
      directory: false,
      included: false,
    })),
  ];
  return rules.length > 0 ? rules : undefined;
}

scans
  .command("budget")
  .description("Preview recommended credit budgets for a scan without launching it")
  .requiredOption("--repo <id>", "repository id")
  .option("--preset <ref>", "scan preset ref (see `zkao presets`)")
  .option("--cyber", "size a Max scan in Cyber mode (verified organizations)")
  .option("--branch <name>", "branch to size for")
  .option("--commit <sha>", "specific commit to size for")
  .option("--base <ref>", "base commit or ref for a diff scan preset")
  .option(
    "--area <key>",
    "audit area to scope the scan to (repeatable; see `zkao areas list`)",
    collect,
    []
  )
  .option(
    "--scope <text>",
    "the code to audit, in your own words, instead of --area or path flags"
  )
  .option(
    "--include-dir <path>",
    "repository-relative directory to include in scope (repeatable)",
    collect,
    []
  )
  .option(
    "--include-file <path>",
    "repository-relative file to include in scope (repeatable)",
    collect,
    []
  )
  .option(
    "--exclude-dir <path>",
    "repository-relative directory to exclude from an included directory (repeatable)",
    collect,
    []
  )
  .option(
    "--exclude-file <path>",
    "repository-relative file to exclude from an included directory (repeatable)",
    collect,
    []
  )
  .action(
    (opts: {
      repo: string;
      preset?: string;
      cyber?: boolean;
      branch?: string;
      commit?: string;
      base?: string;
      area: string[];
      scope?: string;
      includeDir: string[];
      includeFile: string[];
      excludeDir: string[];
      excludeFile: string[];
    }) => {
      const auditScopePaths = buildScopePathRules(opts);
      const body: ScanBudgetRecommendationRequest = {
        repositoryId: opts.repo,
        ...(opts.preset !== undefined ? { presetRef: opts.preset } : {}),
        ...(opts.cyber ? { cyberMode: true } : {}),
        ...(opts.branch !== undefined ? { branch: opts.branch } : {}),
        ...(opts.commit !== undefined ? { commitHash: opts.commit } : {}),
        ...(opts.base !== undefined ? { baseCommit: opts.base } : {}),
        ...(opts.area.length > 0 ? { auditAreaKeys: opts.area } : {}),
        ...(opts.scope !== undefined ? { auditScope: opts.scope } : {}),
        ...(auditScopePaths ? { auditScopePaths } : {}),
      };
      return run((c) => c.recommendScanBudget(body));
    }
  );
scans
  .command("launch")
  .description("Launch a scan")
  .requiredOption("--repo <id>", "repository id")
  .option(
    "--budget <credits>",
    "max budget, in credits (default: the budget zkao recommends for this scan type on this repository)",
    toInt
  )
  .option("--preset <ref>", "scan preset ref (see `zkao presets`)")
  .option("--cyber", "run a Max scan in Cyber mode (verified organizations)")
  .option("--branch <name>", "branch to scan")
  .option("--commit <sha>", "specific commit to scan")
  .option(
    "--base <ref>",
    "base commit or ref of a diff scan; the scan audits only the change from it (requires a diff preset)"
  )
  .option("--message <text>", "commit message (metadata)")
  .option(
    "--guidance <file|->",
    "per-scan guidance from a file (or - for stdin); replaces the repo's guidance for this scan"
  )
  .option(
    "--area <key>",
    "audit area to scope the scan to (repeatable; see `zkao areas list`)",
    collect,
    []
  )
  .option(
    "--scope <text>",
    "the code to audit, in your own words, instead of --area or path flags"
  )
  .option(
    "--include-dir <path>",
    "repository-relative directory to include in scope (repeatable)",
    collect,
    []
  )
  .option(
    "--include-file <path>",
    "repository-relative file to include in scope (repeatable)",
    collect,
    []
  )
  .option(
    "--exclude-dir <path>",
    "repository-relative directory to exclude from an included directory (repeatable)",
    collect,
    []
  )
  .option(
    "--exclude-file <path>",
    "repository-relative file to exclude from an included directory (repeatable)",
    collect,
    []
  )
  .option(
    "--trigger <kind>",
    "where this launch came from, shown on the scan page: github_action, pr_comment, agent or api"
  )
  .option(
    "--pull-request <number>",
    "pull request this scan is about, linked from the scan page",
    toInt
  )
  .option(
    "--comment-id <id>",
    "the comment that asked for the scan, so the scan page links to it (needs --pull-request)"
  )
  .action(
    (opts: {
      repo: string;
      budget?: number;
      preset?: string;
      cyber?: boolean;
      branch?: string;
      commit?: string;
      base?: string;
      message?: string;
      area: string[];
      scope?: string;
      includeDir: string[];
      includeFile: string[];
      excludeDir: string[];
      excludeFile: string[];
      guidance?: string;
      trigger?: string;
      pullRequest?: number;
      commentId?: string;
    }) => {
      const auditScopePaths = buildScopePathRules(opts);
      const body: LaunchScanRequest = {
        repositoryId: opts.repo,
        ...(opts.budget !== undefined ? { creditBudget: opts.budget } : {}),
        ...(opts.preset !== undefined ? { presetRef: opts.preset } : {}),
        ...(opts.cyber ? { cyberMode: true } : {}),
        branch: opts.branch ?? null,
        commitHash: opts.commit ?? null,
        baseCommit: opts.base,
        commitMessage: opts.message ?? null,
        auditAreaKeys: opts.area.length > 0 ? opts.area : undefined,
        auditScope: opts.scope,
        ...(auditScopePaths ? { auditScopePaths } : {}),
        ...(opts.guidance !== undefined
          ? { guidance: readContentArg(opts.guidance) }
          : {}),
        ...(opts.trigger
          ? {
              trigger: {
                kind: opts.trigger as NonNullable<
                  LaunchScanRequest["trigger"]
                >["kind"],
                ...(opts.pullRequest ? { pullRequest: opts.pullRequest } : {}),
                ...(opts.commentId ? { commentId: opts.commentId } : {}),
              },
            }
          : {}),
      };
      return run((c) => c.launchScan(body));
    }
  );
scans
  .command("cancel <scanId>")
  .description("Cancel a running or queued scan")
  .action((scanId: string) => run((c) => c.cancelScan(scanId)));
scans
  .command("resume-triage <scanId>")
  .description("Resume budget-stopped triage with an explicitly authorized credit budget")
  .requiredOption("--budget <credits>", "budget from the scan's triage.resume offer", positiveInteger)
  .requiredOption("--idempotency-key <key>", "stable key to reuse with the same budget when retrying")
  .action((scanId: string, opts: { budget: number; idempotencyKey: string }) =>
    run((c) => c.resumeTriage(scanId, { creditBudget: opts.budget }, { idempotencyKey: opts.idempotencyKey }))
  );
scans
  .command("triage-get <scanId> <runId>")
  .description("Get the status of one resumed triage run")
  .action((scanId: string, runId: string) => run((c) => c.getTriageRun(scanId, runId)));
scans
  .command("triage-wait <scanId> <runId>")
  .description("Wait for one triage run; then check the scan's triage completeness")
  .option("--timeout <seconds>", "give up after this long", positiveInteger)
  .action((scanId: string, runId: string, opts: { timeout?: number }) => {
    const controller = new AbortController();
    const onSigint = () => controller.abort(new Error("Interrupted"));
    process.once("SIGINT", onSigint);
    return run((c) =>
      c.waitForTriageRun(scanId, runId, {
        timeoutMs: opts.timeout === undefined ? undefined : opts.timeout * 1000,
        signal: controller.signal,
        onPoll: (current) => console.error(`  triage ${current.id}: ${current.status}`),
      }).finally(() => process.removeListener("SIGINT", onSigint))
    );
  });
scans
  .command("publish <scanId>")
  .description("Publish a completed scan as a public artifact")
  .option("--password", "generate an access password")
  .action((scanId: string, opts: { password?: boolean }) =>
    run((c) => c.publishScan(scanId, { withPassword: opts.password }))
  );

// --- findings -------------------------------------------------------------

program
  .command("dependencies")
  .description("Compare what a change makes a repository depend on")
  .command("check")
  .description("Check a change against its base and wait for the answer")
  .requiredOption("--repo <id>", "repository id")
  .requiredOption("--base <sha>", "full commit SHA the change will land on")
  .requiredOption("--head <sha>", "full commit SHA of the change")
  .option("--branch <name>", "branch the change will land on (default: the repository's default branch)")
  .option("--timeout <seconds>", "give up after this long", toInt)
  .action(
    (opts: {
      repo: string;
      base: string;
      head: string;
      branch?: string;
      timeout?: number;
    }) =>
      run((c) =>
        c.checkDependencies(
          {
            repositoryId: opts.repo,
            base: opts.base,
            head: opts.head,
            ...(opts.branch ? { branch: opts.branch } : {}),
          },
          opts.timeout ? { timeoutMs: opts.timeout * 1000 } : {}
        )
      )
  );

const findings = program.command("findings").description("Read and triage findings");
findings
  .command("list")
  .option("--scan <id>", "only findings for this scan")
  .option("--page <n>", "page number", toInt)
  .option("--limit <n>", "page size (max 100)", toInt)
  .action((opts: { scan?: string; page?: number; limit?: number }) =>
    run((c) => c.listFindings({ scanId: opts.scan, page: opts.page, limit: opts.limit }))
  );
findings
  .command("details")
  .description(
    "Full detail of a scan's findings or of a set of findings, every page unless --page is given"
  )
  .option("--scan <id>", "only findings for this scan")
  .option("--ids <ids>", "comma-separated finding ids or ZK- labels, at most 50")
  .option("--page <n>", "fetch only this page", toInt)
  .option("--limit <n>", "page size (max 50)", toInt)
  .action((opts: { scan?: string; ids?: string; page?: number; limit?: number }) =>
    run(async (c) => {
      const query = {
        scanId: opts.scan,
        ids: opts.ids?.split(",").map((id) => id.trim()).filter(Boolean),
        limit: opts.limit,
      };
      if (opts.page !== undefined) {
        return c.listFindingDetails({ ...query, page: opts.page });
      }
      const first = await c.listFindingDetails({ ...query, page: 1 });
      const items = [...first.items];
      for (let page = 2; items.length < first.total; page++) {
        const next = await c.listFindingDetails({ ...query, page });
        if (next.items.length === 0) {
          break;
        }
        items.push(...next.items);
      }
      return { items, total: first.total, missing: first.missing };
    })
  );
findings
  .command("get <findingId>")
  .description("Get a finding's full detail")
  .action((findingId: string) => run((c) => c.getFinding(findingId)));
findings
  .command("comment <findingId> <text>")
  .description("Add a comment to a finding")
  .action((findingId: string, text: string) => run((c) => c.addFindingNote(findingId, text)));
findings
  .command("severity <findingId> <level>")
  .description("Override severity (CRITICAL|HIGH|MEDIUM|LOW|INFO, or 'none' to clear)")
  .action((findingId: string, level: string) => {
    const value = level.toLowerCase() === "none" ? null : (level.toUpperCase() as Severity);
    return run((c) => c.setFindingSeverity(findingId, value));
  });
findings
  .command("resolution <findingId> <status>")
  .description("Set resolution status (e.g. RESOLVED, WONT_FIX, FALSE_POSITIVE)")
  .option("--note <text>", "record the why as a comment in the same call")
  .option(
    "--reason <code>",
    "record the why as a catalog code instead (codes depend on the status; a wrong one is rejected with the valid list)"
  )
  .action((findingId: string, status: string, opts: { note?: string; reason?: string }) =>
    run((c) =>
      c.setFindingResolution(findingId, status.toUpperCase() as ResolutionStatus, {
        note: opts.note ? { content: opts.note } : undefined,
        reason: opts.reason as ResolutionReason | undefined,
      })
    )
  );
findings
  .command("triage <findingId> <verdict>")
  .description(
    "Override the AI triage verdict (confirmed|false-positive). Setting the AI's own verdict clears the override"
  )
  .option("--note <text>", "add the why as a comment in the same call")
  .action((findingId: string, verdict: string, opts: { note?: string }) => {
    const status = verdict.toUpperCase().replace(/-/g, "_");
    if (status !== "CONFIRMED" && status !== "FALSE_POSITIVE") {
      fail("The verdict must be confirmed or false-positive.");
    }
    return run((c) => c.overrideFindingTriage(findingId, status, { note: opts.note }));
  });
findings
  .command("publish <findingId>")
  .description("Publish a finding as a public artifact")
  .option("--note <noteId>", "note to pin as the published note")
  .option("--password", "generate an access password")
  .action((findingId: string, opts: { note?: string; password?: boolean }) =>
    run((c) => c.publishFinding(findingId, { noteId: opts.note, withPassword: opts.password }))
  );

// --- questions ------------------------------------------------------------

const questions = program
  .command("questions")
  .description("Read and answer the questions Continuous Security analyses ask");
questions
  .command("list")
  .description("List the open questions")
  .action(() => run((c) => c.listAgentQuestions()));
questions
  .command("answer <questionId>")
  .description("Answer with one of the question's options, a note, or both")
  .option("--option <label>", "the label of one of the question's options")
  .option("--note <text>", "your answer in your own words, or what qualifies the option")
  .action((questionId: string, opts: { option?: string; note?: string }) => {
    if (opts.option === undefined && opts.note === undefined) {
      fail("Pass --option, --note, or both.");
    }
    return run((c) =>
      c.answerAgentQuestion(questionId, {
        ...(opts.option === undefined ? {} : { selectedOption: opts.option }),
        ...(opts.note === undefined ? {} : { note: opts.note }),
      })
    );
  });

// --- reports --------------------------------------------------------------

const SEVERITIES: readonly Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];

function severityArg(value: string): Severity {
  const level = value.toUpperCase() as Severity;
  if (!SEVERITIES.includes(level)) {
    throw new InvalidArgumentError(`Expected one of ${SEVERITIES.join(", ")}.`);
  }
  return level;
}

const reports = program
  .command("reports")
  .description("File, list, and investigate vulnerability reports from outside the team");
reports
  .command("submit <repoId>")
  .description(
    "File a vulnerability report against a repository (reports:write scope). Filing is free. Reading it into claims is charged to the project"
  )
  .requiredOption("--title <text>", "one line naming the flaw")
  .option("--body <text>", "what the flaw is, how to reach it, and what it costs")
  .option("--file <file|->", "read the body from a file, or - for stdin")
  .option(
    "--severity <level>",
    "the reporter's claimed severity, CRITICAL|HIGH|MEDIUM|LOW|INFO. A higher claim is read more closely and costs more",
    severityArg
  )
  .option("--reporter-name <name>", "who found it, for attribution")
  .option("--reporter-email <email>", "the reporter's email address")
  .option("--reporter-github <login>", "the reporter's GitHub login")
  .action(
    (
      repoId: string,
      opts: {
        title: string;
        body?: string;
        file?: string;
        severity?: Severity;
        reporterName?: string;
        reporterEmail?: string;
        reporterGithub?: string;
      }
    ) => {
      if ((opts.body === undefined) === (opts.file === undefined)) {
        fail("Pass the report's body with either --body or --file (- for stdin).");
      }
      const body = opts.body ?? readContentArg(opts.file as string);
      const reporter = {
        ...(opts.reporterName === undefined ? {} : { name: opts.reporterName }),
        ...(opts.reporterEmail === undefined ? {} : { email: opts.reporterEmail }),
        ...(opts.reporterGithub === undefined ? {} : { githubLogin: opts.reporterGithub }),
      };
      return run((c) =>
        c.submitReport(repoId, {
          title: opts.title,
          body,
          ...(opts.severity === undefined ? {} : { claimedSeverity: opts.severity }),
          ...(Object.keys(reporter).length > 0 ? { reporter } : {}),
        })
      );
    }
  );
reports
  .command("list")
  .description("List the reports the project has received, newest first")
  .option(
    "--status <status>",
    "only reports in this status: NEW, TRIAGING, NEEDS_INFO, ACCEPTED, DUPLICATE or REJECTED"
  )
  .option("--page <n>", "page number", toInt)
  .option("--limit <n>", "page size (max 100)", toInt)
  .action((opts: { status?: string; page?: number; limit?: number }) =>
    run((c) =>
      c.listReports({
        page: opts.page,
        limit: opts.limit,
        status: opts.status?.toUpperCase() as ReportStatus | undefined,
      })
    )
  );
reports
  .command("investigate <publicId>")
  .description(
    "Check a report's claims against the code (scans:launch scope). Spends credits. Prints the scan doing the work; follow it with `zkao scans wait`"
  )
  .action((publicId: string) => run((c) => c.investigateReport(publicId)));

// --- billing --------------------------------------------------------------

const billing = program
  .command("billing")
  .description("Read the credit balance available to the project and its usage");
billing
  .command("balance")
  .description("The organization's shared credit balance, what active scans hold, and what is available")
  .action(() => run((c) => c.getBillingBalance()));
billing
  .command("usage")
  .description("Credit ledger movements (defaults to the last 30 days)")
  .option("--from <date>", "ISO date or timestamp to start from")
  .option("--to <date>", "ISO date or timestamp to stop at")
  .option("--limit <n>", "max events to return", toInt)
  .action((opts: { from?: string; to?: string; limit?: number }) =>
    run((c) => c.getBillingUsage(opts))
  );
billing
  .command("summary")
  .description("Per-month credits spent and purchased, newest first")
  .option("--months <n>", "how many months to return", toInt)
  .action((opts: { months?: number }) =>
    run((c) => c.getBillingSummary({ months: opts.months }))
  );

// --- site admin -----------------------------------------------------------

// Hidden from `--help`: these need the `admin` scope, which only a zkao site
// admin can grant. `zkao admin --help` still documents them.
const admin = program
  .command("admin", { hidden: true })
  .description("Site-admin operations on the project");
admin
  .command("manual-audit")
  .description("Record a zkSecurity audit report as a manual audit")
  .requiredOption("--repo <id>", "repository id")
  .requiredOption("--commit <sha>", "commit the audit reviewed")
  .requiredOption(
    "--findings <file|->",
    "findings YAML (report-tool: `just export-findings <slug>`)"
  )
  .option("--report <file|->", "report body markdown (report-tool: `just export-overview <slug>`)")
  .option("--commit-message <text>", "commit message to show with the commit")
  .action(
    (opts: {
      repo: string;
      commit: string;
      findings: string;
      report?: string;
      commitMessage?: string;
    }) =>
      run((c) =>
        c.createManualAudit({
          repositoryId: opts.repo,
          commitHash: opts.commit,
          findingsYaml: readContentArg(opts.findings),
          reportMarkdown: opts.report === undefined ? null : readContentArg(opts.report),
          commitMessage: opts.commitMessage ?? null,
        })
      )
  );

// --- discovery ------------------------------------------------------------

program
  .command("presets")
  .description("List scan presets the project can launch")
  .action(() => run((c) => c.listScanPresets()));

// --- raw API --------------------------------------------------------------

const API_METHODS = new Set<ApiRequestMethod>([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

program
  .command("api <method> <path>")
  .description(
    "Send an authenticated API request (project-relative path by default)"
  )
  .option("--input <file|->", "JSON request body from a file, or - for stdin")
  .option("--data <json>", "inline JSON request body")
  .action(
    (
      rawMethod: string,
      path: string,
      opts: { input?: string; data?: string }
    ) => {
      const upper = rawMethod.toUpperCase() as ApiRequestMethod;
      if (!API_METHODS.has(upper)) {
        fail(
          `Unsupported HTTP method "${rawMethod}". Use GET, POST, PUT, PATCH, or DELETE.`
        );
      }
      if (opts.input !== undefined && opts.data !== undefined) {
        fail("Pass either --input or --data, not both.");
      }
      let body: unknown;
      if (opts.input !== undefined || opts.data !== undefined) {
        const raw =
          opts.input !== undefined ? readContentArg(opts.input) : opts.data!;
        try {
          body = JSON.parse(raw);
        } catch (err) {
          fail(
            `Request body must be valid JSON: ${
              err instanceof Error ? err.message : String(err)
            }`
          );
        }
      }
      return run((c) =>
        c.request(upper, path, body === undefined ? undefined : { body })
      );
    }
  );

/**
 * Node's fetch rejects connection failures with a bare TypeError("fetch
 * failed") and buries the useful part (ECONNREFUSED, ENOTFOUND, host) in
 * `cause` — walk the chain so the user sees it.
 */
function errorMessage(err: unknown): string {
  if (err instanceof AggregateError && err.errors.length > 0) {
    return err.errors.map(errorMessage).join("; ");
  }
  if (!(err instanceof Error)) {
    return String(err);
  }
  const message = err.message || String(err);
  return err.cause ? `${message}: ${errorMessage(err.cause)}` : message;
}

// From the cached registry answer only, so this costs one file read.
printUpdateNotice(version);

program
  .parseAsync()
  // After the command's own output, so a stale cache never delays it. `fail()`
  // exits the process, so this refreshes on the paths that succeed.
  .then(() => refreshUpdateCache(version))
  .catch((err) => {
    if (err instanceof ZkaoApiError) {
      failApi(err);
    }
    console.error(errorMessage(err));
    process.exit(1);
  });
