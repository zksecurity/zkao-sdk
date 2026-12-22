import createClient, { type Client } from "openapi-fetch";
import { DEFAULT_BASE_URL, resolveBaseUrlFromEnv } from "./base-url";
import type { components, paths } from "./generated/types";

export { DEFAULT_BASE_URL } from "./base-url";

type Schemas = components["schemas"];

export type Repository = Schemas["Repository"];
export type PublicRepo = Schemas["PublicRepo"];
export type PublicOrg = Schemas["PublicOrg"];
export type PublicPerson = Schemas["PublicPerson"];
export type PublicPackage = Schemas["PublicPackage"];
export type PackageSignal = Schemas["PackageSignal"];
export type ScorePackageRequest = Schemas["ScorePackageRequest"];
export type PackageScoreResponse = Schemas["PackageScoreResponse"];
export type ScorePackageResult =
  paths["/package-scores"]["post"]["responses"][200]["content"]["application/json"];
export type RemovePackageScoreResult = Schemas["RemovePackageScoreResult"];
export type ContributeSshChallenge = Schemas["ContributeSshChallenge"];
export type ContributeSshAuthResponse = Schemas["ContributeSshAuthResponse"];
export type ContributeBalance = Schemas["ContributeBalance"];
export type UnlockPackageScoresResult = Schemas["UnlockPackageScoresResult"];
type PublicRepoRef = paths["/public/repos/{host}/{owner}/{repo}"]["get"]["parameters"]["path"];
type PublicOrgRef = paths["/public/orgs/{slug}"]["get"]["parameters"]["path"];
type PublicPersonRef = paths["/public/people/{username}"]["get"]["parameters"]["path"];
type PublicPackageRef = paths["/public/packages/{registry}/{name}"]["get"]["parameters"]["path"];
export type PublicPackageRegistry = PublicPackageRef["registry"];
export type Scan = Schemas["Scan"];
export type ScanRetrospective = Schemas["ScanRetrospective"];
export type ScanDetail = Schemas["ScanDetail"];
export type ScopePathRule = Schemas["ScopePathRule"];
export type ScanBudgetRecommendationRequest =
  Schemas["ScanBudgetRecommendationRequest"];
export type ScanBudgetRecommendation = Schemas["ScanBudgetRecommendation"];
export type Finding = Schemas["Finding"];
export type FindingDetail = Schemas["FindingDetail"];
export type FindingDetailsPage = Schemas["PaginatedFindingDetails"];
export type FindingNote = Schemas["FindingNote"];
export type ScanPreset = Schemas["ScanPreset"];
export type LaunchScanRequest = Schemas["LaunchScanRequest"];
export type LaunchScanResult = Schemas["LaunchScanResult"];
export type DependencyCheck = Schemas["DependencyCheck"];
export type DependencyCheckRequest = Schemas["DependencyCheckRequest"];
export interface WaitForDependencyCheckOptions {
  /** Give up after this long. Default: 10 minutes. */
  timeoutMs?: number;
  signal?: AbortSignal;
}
export type CancelScanResult = Schemas["CancelScanResult"];
export type ScanTriage = Schemas["ScanTriage"];
export type TriageRun = Schemas["TriageRun"];
type ResumeTriageOperation = paths["/projects/{projectId}/scans/{scanId}/triage/resume"]["post"];
export type ResumeTriageRequest = ResumeTriageOperation["requestBody"]["content"]["application/json"];
export type ResumeTriageResult = ResumeTriageOperation["responses"][200]["content"]["application/json"];
export type RegressionTestRun = Schemas["RegressionTestRun"];
export type RegressionTestReadiness = Schemas["RegressionTestReadiness"];
export type RegressionTestValidation = Schemas["RegressionTestValidation"];
type CreateRegressionTestOperation = paths["/projects/{projectId}/findings/{findingId}/regression-tests"]["post"];
export type CreateRegressionTestRequest = CreateRegressionTestOperation["requestBody"]["content"]["application/json"];
export type CreateRegressionTestResult = CreateRegressionTestOperation["responses"][202]["content"]["application/json"];
export type ChangeNote = Schemas["ChangeNote"];
export type Severity = Schemas["Severity"];
export type ResolutionStatus = Schemas["ResolutionStatus"];
export type ResolutionReason = Schemas["ResolutionReason"];
export type TriageStatus = Schemas["TriageStatus"];
export type ScanStatus = Schemas["ScanStatus"];
export type PublishArtifactResult = Schemas["PublishArtifactResult"];
export type RepositoryGuidance = Schemas["RepositoryGuidance"];
export type AuditArea = Schemas["AuditArea"];
export type AuditAreaList = Schemas["AuditAreaList"];
export type DeleteAuditAreaResult = Schemas["DeleteAuditAreaResult"];
export type ContinuousFeatureId = Schemas["ContinuousFeatureId"];
export type ContinuousTesting = Schemas["ContinuousTesting"];
export type SetContinuousTestingRequest = Schemas["SetContinuousTestingRequest"];
export type GiveContinuousCreditsRequest = Schemas["GiveContinuousCreditsRequest"];
export type ContinuousTestingWarning = Schemas["ContinuousTestingWarning"];
export type RemoveContinuousTestingResult =
  Schemas["RemoveContinuousTestingResult"];
export type FindingTriageResult = Schemas["FindingTriageResult"];
export type AgentQuestion = Schemas["AgentQuestion"];
export type SetGuidanceResult = Schemas["SetGuidanceResult"];
export type TokenInfo = Schemas["TokenInfo"];
export type Organization = Schemas["Organization"];
export type Project = Schemas["Project"];
type MoveRepositoryOperation =
  paths["/organizations/{organizationId}/repositories/{repositoryId}/move"]["post"];
export type MoveRepositoryResult =
  MoveRepositoryOperation["responses"][200]["content"]["application/json"];
export type BillingBalance = Schemas["BillingBalance"];
export type BillingUsage = Schemas["BillingUsage"];
export type UsageEvent = Schemas["UsageEvent"];
export type UsageEventType = Schemas["UsageEventType"];
export type BillingSummary = Schemas["BillingSummary"];
export type InvestigateReportResult = Schemas["InvestigateReportResult"];
export type Report = Schemas["Report"];
export type SubmitReportRequest = Schemas["SubmitReportRequest"];
export type SubmitReportResult = Schemas["SubmitReportResult"];
export type FindingConfirmedEvent = Schemas["FindingConfirmedEvent"];
export type ScanCompletedEvent = Schemas["ScanCompletedEvent"];
export type WebhookTestEvent = Schemas["WebhookTestEvent"];
/** The body of a webhook request. Switch on `type`. */
export type WebhookEvent =
  | FindingConfirmedEvent
  | ScanCompletedEvent
  | WebhookTestEvent;
/** The triage statuses a report moves through. */
export type ReportStatus =
  | "NEW"
  | "TRIAGING"
  | "NEEDS_INFO"
  | "ACCEPTED"
  | "DUPLICATE"
  | "REJECTED";
export type Advisory = Schemas["Advisory"];
export type AdvisoryDetail = Schemas["AdvisoryDetail"];
export type AdvisoryAffected = Schemas["AdvisoryAffected"];
/** One affected version line, as a caller states it. */
export type AdvisoryAffectedInput = {
  repository: { owner: string; name: string };
  introducedIn: string;
  fixedIn?: string | null;
};
export type AdvisoryNotice = Schemas["AdvisoryNotice"];
export type AdvisoryContact = Schemas["AdvisoryContact"];
/** How early a contact is told. */
export type ContactTier = "EMBARGO" | "DOWNSTREAM" | "ANNOUNCE";
/** Whether a contact can be written to. Only ACTIVE hears anything. */
export type ContactStatus =
  | "ACTIVE"
  | "PENDING_VERIFICATION"
  | "BOUNCED"
  | "UNSUBSCRIBED";
/** A contact as a caller states it. */
export type AdvisoryContactInput = {
  email: string;
  organization: string;
  tier: ContactTier;
  /** The repositories this contact runs. At least one. */
  software: { owner: string; name: string }[];
  name?: string | null;
  title?: string | null;
  notes?: string | null;
  tags?: string[];
};
/** The statuses an advisory moves through. */
export type AdvisoryStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "UNDER_EMBARGO"
  | "PUBLISHED"
  | "WITHDRAWN";
export type UsageMonthSummary = Schemas["UsageMonthSummary"];
export type Paginated<T> = { items: T[]; page: number; limit: number; total: number };

/**
 * Body of `createManualAudit`. Not part of the published OpenAPI spec: the
 * endpoint needs the `admin` scope, which only a zkao site admin can grant.
 */
export type ManualAuditRequest = {
  /** Repository the audit covers. */
  repositoryId: string;
  /** Commit the audit reviewed (7-64 hex characters). */
  commitHash: string;
  commitMessage?: string | null;
  /** Findings YAML, as report-tool's `just export-findings <slug>` prints it. */
  findingsYaml: string;
  /** Report body markdown, shown on the scan page. */
  reportMarkdown?: string | null;
};

export type ManualAuditResult = {
  scanId: string;
  findingsCreated: number;
};

export type ZkaoClientOptions = {
  /**
   * A project API token (`zkao_proj_<keyId>_<secret>`), or an organization
   * token (`zkao_org_<keyId>_<secret>`) of the project's organization.
   */
  token: string;
  /** The id of the project to work on. A project token reaches only its own. */
  projectId: string;
  /**
   * API base URL, used verbatim. When omitted, resolved from `ZKAO_URL`
   * (see {@link resolveBaseUrlFromEnv}), falling back to production
   * (`https://zkao.io/api/v1`).
   */
  baseUrl?: string;
  /** Optional custom fetch (e.g. for tests or proxies). */
  fetch?: typeof fetch;
};

export type ZkaoOrganizationClientOptions = Omit<ZkaoClientOptions, "token" | "projectId"> & {
  /** An organization token: `zkao_org_<keyId>_<secret>`. */
  token: string;
  /** The organization's id, as `getTokenInfo` reports it. */
  organizationId: string;
};

/** Terminal scan statuses: polling can stop once a scan reaches one of these. */
export const TERMINAL_SCAN_STATUSES: readonly ScanStatus[] = [
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

export function isTerminalScanStatus(status: ScanStatus): boolean {
  return TERMINAL_SCAN_STATUSES.includes(status);
}

export type WaitForRepositoryReadyOptions = {
  /** First poll delay, in ms (default 5000). Grows with backoff up to maxIntervalMs. */
  intervalMs?: number;
  /** Cap on the poll delay, in ms (default 30000). */
  maxIntervalMs?: number;
  /** Give up after this long, in ms (default 30m). Throws on timeout. */
  timeoutMs?: number;
  /** Abort the wait (e.g. on Ctrl-C). Rejects with the abort reason. */
  signal?: AbortSignal;
};

export type WaitForScanOptions = {
  /** First poll delay, in ms (default 5000). Grows with backoff up to maxIntervalMs. */
  intervalMs?: number;
  /** Cap on the poll delay, in ms (default 30000). */
  maxIntervalMs?: number;
  /** Give up after this long, in ms (default 1h). Throws on timeout. */
  timeoutMs?: number;
  /** Abort the wait (e.g. on Ctrl-C). Rejects with the abort reason. */
  signal?: AbortSignal;
  /** Called with the latest detail on each non-terminal poll (for progress UI). */
  onPoll?: (scan: ScanDetail) => void;
};

export type WaitForTriageRunOptions = Omit<WaitForScanOptions, "onPoll"> & {
  /** Called with the requested triage run on each non-terminal poll. */
  onPoll?: (run: TriageRun) => void;
};

/** Thrown for any non-2xx response, carrying the API error envelope. */
export class ZkaoApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterMs?: number;
  /** `budget_below_minimum` only: the least the launch could reserve, in credits. */
  readonly minimumCredits?: number;
  constructor(
    status: number,
    code: string,
    message: string,
    minimumCredits?: number,
    retryAfterMs?: number
  ) {
    super(message);
    this.name = "ZkaoApiError";
    this.status = status;
    this.code = code;
    if (retryAfterMs !== undefined) {
      this.retryAfterMs = retryAfterMs;
    }
    if (minimumCredits !== undefined) {
      this.minimumCredits = minimumCredits;
    }
  }
}

type FetchResult<T> = {
  data?: T;
  error?: unknown;
  response: Response;
};

function unwrap<T>(result: FetchResult<T>): T {
  if (result.response.ok && result.data !== undefined) {
    return result.data;
  }
  const envelope = result.error as
    | { error?: { code?: string; message?: string; minimumCredits?: unknown } }
    | undefined;
  const minimumCredits = envelope?.error?.minimumCredits;
  throw new ZkaoApiError(
    result.response.status,
    envelope?.error?.code ?? "error",
    envelope?.error?.message ?? result.response.statusText,
    typeof minimumCredits === "number" ? minimumCredits : undefined,
    parseRetryAfterMs(result.response.headers.get("retry-after")) ?? undefined
  );
}

function createPublicClient(
  options: Pick<ZkaoClientOptions, "baseUrl" | "fetch">
) {
  return createClient<paths>({
    baseUrl: options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
    credentials: "omit",
    cache: "no-store",
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
}

function isSafePathSegment(part: string): boolean {
  return Boolean(part) && part !== "." && part !== ".." && !part.includes("/");
}

export async function getPublicRepo(
  options: PublicRepoRef & Pick<ZkaoClientOptions, "baseUrl" | "fetch">
): Promise<PublicRepo> {
  const { host, owner, repo } = options;
  if ([host, owner, repo].some((part) => !isSafePathSegment(part))) {
    throw new Error("Expected a host, owner and repository name without slashes.");
  }
  const http = createPublicClient(options);
  const result = await http.GET("/public/repos/{host}/{owner}/{repo}", {
    params: { path: { host, owner, repo } },
  });
  return unwrap(result).repo;
}

export async function getPublicOrg(
  options: PublicOrgRef & Pick<ZkaoClientOptions, "baseUrl" | "fetch">
): Promise<PublicOrg> {
  const { slug } = options;
  if (!isSafePathSegment(slug)) {
    throw new Error("Expected an organization slug without slashes.");
  }
  const http = createPublicClient(options);
  const result = await http.GET("/public/orgs/{slug}", {
    params: { path: { slug } },
  });
  return unwrap(result).organization;
}

export async function getPublicPerson(
  options: PublicPersonRef & Pick<ZkaoClientOptions, "baseUrl" | "fetch">
): Promise<PublicPerson> {
  const { username } = options;
  if (!isSafePathSegment(username)) {
    throw new Error("Expected a username without slashes.");
  }
  const http = createPublicClient(options);
  const result = await http.GET("/public/people/{username}", {
    params: { path: { username } },
  });
  return unwrap(result).person;
}

const PUBLIC_PACKAGE_REGISTRIES = new Set<string>([
  "npm",
  "crates.io",
  "go",
  "pypi",
]);

export async function getPublicPackage(
  options: PublicPackageRef &
    Pick<ZkaoClientOptions, "baseUrl" | "fetch"> & { token?: string }
): Promise<PublicPackage> {
  const { registry, name, token } = options;
  if (!PUBLIC_PACKAGE_REGISTRIES.has(registry)) {
    throw new Error(`Unsupported package registry "${registry}". Expected npm, crates.io, go, or pypi.`);
  }
  const segments = name.split("/");
  if (!name || segments.some((part) => !part || part === "." || part === "..")) {
    throw new Error("Expected a valid package name.");
  }
  const http = token
    ? createClient<paths>({
        baseUrl: options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
        headers: { Authorization: `Bearer ${token}` },
        ...(options.fetch ? { fetch: options.fetch } : {}),
      })
    : createPublicClient(options);
  const result = await http.GET("/public/packages/{registry}/{name}", {
    params: { path: { registry, name } },
  });
  return unwrap(result).package;
}

/**
 * Which project and organization a token belongs to, plus its scopes and
 * limits. Needs no project id, so it works with a token whose project is
 * unknown. Any valid token may call it. For an organization token, `kind` is
 * `"organization"` and `project` is `null`.
 */
export async function getTokenInfo(
  options: Omit<ZkaoClientOptions, "projectId">
): Promise<TokenInfo> {
  const http = createClient<paths>({
    baseUrl: options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
    headers: { Authorization: `Bearer ${options.token}` },
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  return unwrap(await http.GET("/token"));
}

/**
 * Contribute a score (1 to 5) and 2 to 10 structured trustworthiness signals
 * for a public package. Accepts a personal `zkao_contrib_...` token or a
 * project/organization token with the `packages:score` scope.
 */
export async function scorePackage(
  options: Omit<ZkaoClientOptions, "projectId"> & ScorePackageRequest
): Promise<ScorePackageResult> {
  const { token, baseUrl, fetch: fetchImpl, ...body } = options;
  const http = createClient<paths>({
    baseUrl: baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
    headers: { Authorization: `Bearer ${token}` },
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
  return unwrap(await http.POST("/package-scores", { body }));
}

/** Spend 1 earned point to unlock community signals for a public package. */
export async function unlockPackageScores(
  options: Omit<ZkaoClientOptions, "projectId"> & {
    registry: ScorePackageRequest["registry"];
    name: string;
  }
): Promise<UnlockPackageScoresResult> {
  const { token, baseUrl, fetch: fetchImpl, registry, name } = options;
  const http = createClient<paths>({
    baseUrl: baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
    headers: { Authorization: `Bearer ${token}` },
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
  return unwrap(
    await http.POST("/package-scores/unlock", { body: { registry, name } })
  );
}

/** Read contribute-to-learn points balance and registration status. */
export async function getContributeBalance(
  options: Omit<ZkaoClientOptions, "projectId">
): Promise<ContributeBalance> {
  const { token, baseUrl, fetch: fetchImpl } = options;
  const http = createClient<paths>({
    baseUrl: baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
    headers: { Authorization: `Bearer ${token}` },
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
  return unwrap(await http.GET("/contribute/balance"));
}

/** Issue a single-use SSH auth challenge bound to a GitHub username. */
export async function createContributeSshChallenge(
  options: { githubLogin: string } & Pick<ZkaoClientOptions, "baseUrl" | "fetch">
): Promise<ContributeSshChallenge> {
  const http = createPublicClient(options);
  return unwrap(
    await http.POST("/public/contribute/challenge", {
      body: { githubLogin: options.githubLogin },
    })
  );
}

/** Exchange an SSHSIG-signed challenge for a personal `zkao_contrib_...` bearer token. */
export async function exchangeContributeSshAuth(
  options: {
    payload: string;
    signature: string;
    label?: string;
  } & Pick<ZkaoClientOptions, "baseUrl" | "fetch">
): Promise<ContributeSshAuthResponse> {
  const http = createPublicClient(options);
  return unwrap(
    await http.POST("/public/contribute/auth/ssh", {
      body: {
        payload: options.payload,
        signature: options.signature,
        ...(options.label ? { label: options.label } : {}),
      },
    })
  );
}

/**
 * Remove the token's organization's current score on a public package.
 * Accepts either a project or organization token with the `packages:score`
 * scope whose creator is an owner or admin of the organization.
 */
export async function removePackageScore(
  options: Omit<ZkaoClientOptions, "projectId"> & {
    registry: ScorePackageRequest["registry"];
    name: string;
  }
): Promise<RemovePackageScoreResult> {
  const { token, baseUrl, fetch: fetchImpl, registry, name } = options;
  const http = createClient<paths>({
    baseUrl: baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
    headers: { Authorization: `Bearer ${token}` },
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
  return unwrap(
    await http.DELETE("/package-scores", {
      params: { query: { registry, name } },
    })
  );
}

/**
 * Typed client for one organization, for an organization token. It lists,
 * creates, and renames the organization's projects, and connects and moves
 * their repositories. Everything inside one project goes through
 * {@link ZkaoOrganizationClient.project}.
 *
 * No token can manage members, create tokens, archive or delete a project, or
 * buy credits.
 */
export class ZkaoOrganizationClient {
  private readonly http: Client<paths>;
  private readonly organizationId: string;
  private readonly options: ZkaoOrganizationClientOptions;

  constructor(options: ZkaoOrganizationClientOptions) {
    this.organizationId = options.organizationId;
    this.options = options;
    this.http = createClient<paths>({
      baseUrl: options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL,
      headers: { Authorization: `Bearer ${options.token}` },
      ...(options.fetch ? { fetch: options.fetch } : {}),
    });
  }

  private get path() {
    return { organizationId: this.organizationId };
  }

  /** A client for one project of the organization, with the same token. */
  project(projectId: string): ZkaoClient {
    return new ZkaoClient({
      token: this.options.token,
      projectId,
      ...(this.options.baseUrl === undefined ? {} : { baseUrl: this.options.baseUrl }),
      ...(this.options.fetch ? { fetch: this.options.fetch } : {}),
    });
  }

  /** The organization's projects (requires the `read` scope). */
  async listProjects(
    opts: { page?: number; limit?: number } = {}
  ): Promise<Paginated<Project>> {
    const res = await this.http.GET("/organizations/{organizationId}/projects", {
      params: { path: this.path, query: { page: opts.page, limit: opts.limit } },
    });
    return unwrap(res);
  }

  /**
   * Create a project (requires the `projects:write` scope). The token reaches
   * it at once. A name already used in the organization is a `409`.
   */
  async createProject(name: string, description?: string | null): Promise<Project> {
    const res = await this.http.POST("/organizations/{organizationId}/projects", {
      params: { path: this.path },
      body: { name, ...(description === undefined ? {} : { description }) },
    });
    return unwrap(res).project;
  }

  /**
   * Rename a project or change its description (requires the `projects:write`
   * scope). Pass `name`, `description`, or both. The project's `slug` stays.
   */
  async updateProject(
    projectId: string,
    changes: { name?: string; description?: string | null }
  ): Promise<Project> {
    const res = await this.http.PATCH(
      "/organizations/{organizationId}/projects/{projectId}",
      { params: { path: { ...this.path, projectId } }, body: changes }
    );
    return unwrap(res).project;
  }

  /**
   * Connect a GitHub repository to a project (requires the
   * `repositories:write` scope). The dashboard's checks apply: a private
   * repository needs the zkao GitHub App, and the token's creator needs access
   * to it on GitHub. The new repository is `analyzing` at first, so wait with
   * `project(projectId).waitForRepositoryReady(repository.id)` before scanning.
   */
  async connectRepository(
    projectId: string,
    repository: { owner: string; name: string }
  ): Promise<Repository> {
    const res = await this.http.POST(
      "/organizations/{organizationId}/projects/{projectId}/repositories",
      { params: { path: { ...this.path, projectId } }, body: repository }
    );
    return unwrap(res).repository;
  }

  /**
   * Move a repository, with its scans and findings, to another project of the
   * organization (requires the `repositories:write` scope). A `409` means it
   * cannot move right now, and the message says why.
   */
  async moveRepository(
    repositoryId: string,
    projectId: string
  ): Promise<MoveRepositoryResult> {
    const res = await this.http.POST(
      "/organizations/{organizationId}/repositories/{repositoryId}/move",
      { params: { path: { ...this.path, repositoryId } }, body: { projectId } }
    );
    return unwrap(res);
  }

  /** Contribute this organization's public score and signals for a package (`packages:score`). */
  async scorePackage(
    input: ScorePackageRequest
  ): Promise<ScorePackageResult> {
    return unwrap(await this.http.POST("/package-scores", { body: input }));
  }

  /** Spend 1 point to unlock community signals for a public package. */
  async unlockPackageScores(input: {
    registry: ScorePackageRequest["registry"];
    name: string;
  }): Promise<UnlockPackageScoresResult> {
    return unwrap(
      await this.http.POST("/package-scores/unlock", { body: input })
    );
  }

  /** Read this organization's contribute-to-learn points balance. */
  async getContributeBalance(): Promise<ContributeBalance> {
    return unwrap(await this.http.GET("/contribute/balance"));
  }

  /** Remove this organization's current public score for a package (`packages:score`). */
  async removePackageScore(input: {
    registry: ScorePackageRequest["registry"];
    name: string;
  }): Promise<RemovePackageScoreResult> {
    return unwrap(
      await this.http.DELETE("/package-scores", {
        params: { query: { registry: input.registry, name: input.name } },
      })
    );
  }
}

export type ApiRequestMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiRequestOptions = {
  body?: unknown;
  signal?: AbortSignal;
};

/**
 * Typed client for one zkao project. Every call is scoped to that project; see
 * https://zkao.io/openapi/v1.yaml for the full contract.
 */
export class ZkaoClient {
  private readonly http: Client<paths>;
  private readonly projectId: string;
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ZkaoClientOptions) {
    this.projectId = options.projectId;
    this.baseUrl = options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.fetchImpl = options.fetch ?? fetch;
    this.http = createClient<paths>({
      baseUrl: this.baseUrl,
      headers: { Authorization: `Bearer ${this.token}` },
      ...(options.fetch ? { fetch: options.fetch } : {}),
    });
  }

  /**
   * POST a JSON body to a project route that is not in the generated `paths`.
   * Same error envelope handling as the typed calls.
   */
  /**
   * Send an authenticated request to any API endpoint. A project-relative path
   * like `/scans` or `/custom-hunts` resolves under `/projects/{projectId}`;
   * paths starting with `/projects/`, `/organizations/`, `/public/`, or
   * `/token` resolve directly against the API root.
   */
  async request<T = unknown>(
    method: ApiRequestMethod,
    path: string,
    opts: ApiRequestOptions = {}
  ): Promise<T> {
    if (!path || path.includes("://") || path.startsWith("//")) {
      throw new Error(`Invalid API path "${path}"`);
    }
    const normalized = path.startsWith("/") ? path : `/${path}`;
    const base = this.baseUrl.replace(/\/+$/, "");
    const rootScoped =
      normalized.startsWith("/projects/") ||
      normalized.startsWith("/organizations/") ||
      normalized.startsWith("/public/") ||
      normalized === "/token" ||
      normalized.startsWith("/token?") ||
      normalized.startsWith("/token/") ||
      normalized === "/package-scores" ||
      normalized.startsWith("/package-scores?");
    const url = rootScoped
      ? `${base}${normalized}`
      : `${base}/projects/${encodeURIComponent(this.projectId)}${normalized}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
    };
    const init: RequestInit = {
      method,
      headers,
      signal: opts.signal,
    };
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    let payload: unknown;
    if (text.length > 0) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = undefined;
      }
    }
    if (response.ok) {
      return (payload ?? null) as T;
    }
    return unwrap<T>({ error: payload, response });
  }

  private async postUntyped<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>("POST", path, { body });
  }

  private get path() {
    return { projectId: this.projectId };
  }

  // --- Token --------------------------------------------------------------

  /** The calling token, and the project and organization it belongs to. */
  async getTokenInfo(): Promise<TokenInfo> {
    return unwrap(await this.http.GET("/token"));
  }

  /** Contribute the organization's public score and signals for a package (`packages:score`). */
  async scorePackage(
    input: ScorePackageRequest
  ): Promise<ScorePackageResult> {
    return unwrap(await this.http.POST("/package-scores", { body: input }));
  }

  /** Spend 1 point to unlock community signals for a public package. */
  async unlockPackageScores(input: {
    registry: ScorePackageRequest["registry"];
    name: string;
  }): Promise<UnlockPackageScoresResult> {
    return unwrap(
      await this.http.POST("/package-scores/unlock", { body: input })
    );
  }

  /** Read the organization's contribute-to-learn points balance. */
  async getContributeBalance(): Promise<ContributeBalance> {
    return unwrap(await this.http.GET("/contribute/balance"));
  }

  /** Remove the organization's current public score for a package (`packages:score`). */
  async removePackageScore(input: {
    registry: ScorePackageRequest["registry"];
    name: string;
  }): Promise<RemovePackageScoreResult> {
    return unwrap(
      await this.http.DELETE("/package-scores", {
        params: { query: { registry: input.registry, name: input.name } },
      })
    );
  }

  // --- Repositories -------------------------------------------------------

  async listRepositories(): Promise<Repository[]> {
    const res = await this.http.GET("/projects/{projectId}/repositories", {
      params: { path: this.path },
    });
    return unwrap(res).repositories;
  }

  /**
   * Block until a repository is ready to scan, then return it.
   *
   * A repository added moments ago is still being analyzed, and launching a
   * scan against it fails with `repository_initializing`. Call this between
   * adding a repository and launching its first scan rather than retrying the
   * launch and swallowing the error.
   */
  async waitForRepositoryReady(
    repositoryId: string,
    opts: WaitForRepositoryReadyOptions = {}
  ): Promise<Repository> {
    const intervalMs = opts.intervalMs ?? 5000;
    const maxIntervalMs = opts.maxIntervalMs ?? 30_000;
    const timeoutMs = opts.timeoutMs ?? 30 * 60 * 1000;
    const deadline = Date.now() + timeoutMs;

    for (let attempt = 0; ; attempt++) {
      throwIfAborted(opts.signal);

      const res = await this.http.GET("/projects/{projectId}/repositories", {
        params: { path: this.path },
        signal: opts.signal,
      });
      const retryAfterMs = parseRetryAfterMs(
        res.response.headers.get("retry-after")
      );

      if (res.response.status !== 429) {
        const repository = unwrap(res).repositories.find(
          (candidate) => candidate.id === repositoryId
        );
        if (!repository) {
          throw new Error(
            `Repository ${repositoryId} is not in this project (or this token's allowlist)`
          );
        }
        if (repository.readiness === "ready") {
          return repository;
        }
      }

      const backoffMs = Math.min(
        maxIntervalMs,
        Math.round(intervalMs * 1.5 ** attempt)
      );
      const baseMs = retryAfterMs ?? backoffMs;
      const delayMs = baseMs + Math.round(Math.random() * baseMs * 0.2);

      if (Date.now() + delayMs > deadline) {
        throw new Error(
          `Timed out waiting for repository ${repositoryId} to be ready after ${timeoutMs}ms`
        );
      }
      await sleep(delayMs, opts.signal);
    }
  }

  /** Read a repository's configured guidance (requires the `read` scope). */
  async getRepositoryGuidance(repositoryId: string): Promise<RepositoryGuidance> {
    const res = await this.http.GET(
      "/projects/{projectId}/repositories/{repositoryId}/guidance",
      { params: { path: { ...this.path, repositoryId } } }
    );
    return unwrap(res);
  }

  /**
   * Set (or clear, with `null`) a repository's guidance (requires the
   * `guidance:write` scope). Pass `expectedContent` for an optimistic
   * compare-and-set: send the content you last read (or `null` for "currently
   * cleared") to get a `409` instead of clobbering a concurrent change. Writing
   * the same content that is already stored is a no-op (`unchanged: true`).
   * `diff` is a unified diff from the guidance the write replaced.
   */
  async setRepositoryGuidance(
    repositoryId: string,
    content: string | null,
    opts: { expectedContent?: string | null } = {}
  ): Promise<SetGuidanceResult> {
    const res = await this.http.PUT(
      "/projects/{projectId}/repositories/{repositoryId}/guidance",
      {
        params: { path: { ...this.path, repositoryId } },
        body:
          "expectedContent" in opts
            ? { content, expectedContent: opts.expectedContent }
            : { content },
      }
    );
    return unwrap(res);
  }

  // --- Audit areas --------------------------------------------------------

  /**
   * List a repository's audit areas (requires the `read` scope).
   *
   * An area is a named subsystem a scan can be scoped to: pass its `key` in
   * `auditAreaKeys` when launching. Sizes come from one branch's map, so an
   * area that map no longer names is returned without one. Defaults to the
   * repository's default branch.
   */
  async listAuditAreas(
    repositoryId: string,
    opts: { branch?: string } = {}
  ): Promise<AuditAreaList> {
    const res = await this.http.GET(
      "/projects/{projectId}/repositories/{repositoryId}/audit-areas",
      {
        params: {
          path: { ...this.path, repositoryId },
          query: opts.branch === undefined ? {} : { branch: opts.branch },
        },
      }
    );
    return unwrap(res);
  }

  /**
   * Add a custom audit area (requires the `guidance:write` scope).
   *
   * An area is a name and a description, never a file list: a scan resolves it
   * against the code at the commit it runs on. The returned `key` is derived
   * from the name.
   */
  async createAuditArea(
    repositoryId: string,
    name: string,
    description?: string | null
  ): Promise<AuditArea> {
    const res = await this.http.POST(
      "/projects/{projectId}/repositories/{repositoryId}/audit-areas",
      {
        params: { path: { ...this.path, repositoryId } },
        body: { name, description: description ?? null },
      }
    );
    return unwrap(res).area;
  }

  /**
   * Delete a custom audit area (requires the `guidance:write` scope). An area
   * a scan's map named is refused with a `409`.
   */
  async deleteAuditArea(
    repositoryId: string,
    areaKey: string
  ): Promise<DeleteAuditAreaResult> {
    const res = await this.http.DELETE(
      "/projects/{projectId}/repositories/{repositoryId}/audit-areas/{areaKey}",
      { params: { path: { ...this.path, repositoryId, areaKey } } }
    );
    return unwrap(res);
  }

  // --- Continuous Testing -------------------------------------------------

  /**
   * Read a branch's Continuous Security schedule, available and enabled
   * analyses, and monthly budget bounds. Requires `read`.
   * Defaults to the repository's default branch.
   */
  async getContinuousTesting(
    repositoryId: string,
    opts: { branch?: string } = {}
  ): Promise<ContinuousTesting> {
    const res = await this.http.GET(
      "/projects/{projectId}/repositories/{repositoryId}/continuous-testing",
      {
        params: {
          path: { ...this.path, repositoryId },
          query: opts.branch === undefined ? {} : { branch: opts.branch },
        },
      }
    );
    return unwrap(res);
  }

  /**
   * Configure Continuous Security on a branch. Requires `automations:write`.
   * Use `enableFeatures` to add analyses, or `enabledFeatures` to replace
   * the selection. A new schedule uses the default monthly credits when
   * enabled without an explicit budget.
   */
  async setContinuousTesting(
    repositoryId: string,
    body: SetContinuousTestingRequest
  ): Promise<ContinuousTesting> {
    const res = await this.http.PUT(
      "/projects/{projectId}/repositories/{repositoryId}/continuous-testing",
      { params: { path: { ...this.path, repositoryId } }, body }
    );
    return unwrap(res);
  }

  /**
   * Give zkao credits on a branch, spent right away and never repeated
   * (requires `automations:write`). On a branch with no schedule, this starts
   * Continuous Security funded by these credits alone. Each call gives again:
   * read the branch before retrying a request whose outcome is unknown.
   */
  async giveContinuousCredits(
    repositoryId: string,
    body: GiveContinuousCreditsRequest
  ): Promise<ContinuousTesting> {
    const res = await this.http.POST(
      "/projects/{projectId}/repositories/{repositoryId}/continuous-testing/credits",
      { params: { path: { ...this.path, repositoryId } }, body }
    );
    return unwrap(res);
  }

  /**
   * Remove a repository's Continuous Testing schedule for one branch
   * (requires the `automations:write` scope). Scans it already ran are kept.
   */
  async removeContinuousTesting(
    repositoryId: string,
    opts: { branch?: string } = {}
  ): Promise<RemoveContinuousTestingResult> {
    const res = await this.http.DELETE(
      "/projects/{projectId}/repositories/{repositoryId}/continuous-testing",
      {
        params: {
          path: { ...this.path, repositoryId },
          query: opts.branch === undefined ? {} : { branch: opts.branch },
        },
      }
    );
    return unwrap(res);
  }

  /**
   * Plan a branch's next Continuous Security analysis without running it, as
   * "Prepare next analysis" does in the app (requires the `automations:write`
   * scope). Preparing spends no credits.
   */
  async prepareContinuousTesting(
    repositoryId: string,
    branch: string
  ): Promise<{ preparing: true }> {
    const res = await this.http.POST(
      "/projects/{projectId}/repositories/{repositoryId}/continuous-testing/prepare",
      { params: { path: { ...this.path, repositoryId } }, body: { branch } }
    );
    return unwrap(res);
  }

  /** The open questions the project's continuous analyses asked its members. */
  async listAgentQuestions(): Promise<{ questions: AgentQuestion[] }> {
    const res = await this.http.GET("/projects/{projectId}/agent-questions", {
      params: { path: this.path },
    });
    return unwrap(res);
  }

  /**
   * Answer an analysis's question with one of its options, a note, or both
   * (requires the `guidance:write` scope). The answer reaches the analysis's
   * next session.
   */
  async answerAgentQuestion(
    questionId: string,
    answer: { selectedOption?: string; note?: string }
  ): Promise<{ questionId: string; status: "ANSWERED" }> {
    const res = await this.http.POST(
      "/projects/{projectId}/agent-questions/{questionId}/answer",
      { params: { path: { ...this.path, questionId } }, body: answer }
    );
    return unwrap(res);
  }

  // --- Scans --------------------------------------------------------------

  async listScans(opts: { page?: number; limit?: number } = {}): Promise<Paginated<Scan>> {
    const res = await this.http.GET("/projects/{projectId}/scans", {
      params: { path: this.path, query: { page: opts.page, limit: opts.limit } },
    });
    return unwrap(res);
  }

  async getScan(scanId: string): Promise<ScanDetail> {
    const res = await this.http.GET("/projects/{projectId}/scans/{scanId}", {
      params: { path: { ...this.path, scanId } },
    });
    return unwrap(res).scan;
  }

  /**
   * Poll a scan until it reaches a terminal status (COMPLETED / FAILED /
   * CANCELLED) and return the final detail. Honors the server's `Retry-After`
   * header when present; otherwise backs off exponentially with jitter between
   * `intervalMs` and `maxIntervalMs`. A `429` is treated as "slow down", not an
   * error. Prefer this over a hand-rolled `getScan` loop so the server is not
   * hammered.
   */
  async waitForScan(
    scanId: string,
    opts: WaitForScanOptions = {}
  ): Promise<ScanDetail> {
    const intervalMs = opts.intervalMs ?? 5000;
    const maxIntervalMs = opts.maxIntervalMs ?? 30_000;
    const timeoutMs = opts.timeoutMs ?? 60 * 60 * 1000;
    const deadline = Date.now() + timeoutMs;

    for (let attempt = 0; ; attempt++) {
      throwIfAborted(opts.signal);

      const res = await this.http.GET("/projects/{projectId}/scans/{scanId}", {
        params: { path: { ...this.path, scanId } },
        signal: opts.signal,
      });

      const retryAfterMs = parseRetryAfterMs(
        res.response.headers.get("retry-after")
      );

      if (res.response.status !== 429) {
        const scan = unwrap(res).scan;
        if (isTerminalScanStatus(scan.status)) {
          return scan;
        }
        opts.onPoll?.(scan);
      }

      const backoffMs = Math.min(
        maxIntervalMs,
        Math.round(intervalMs * 1.5 ** attempt)
      );
      const baseMs = retryAfterMs ?? backoffMs;
      const delayMs = baseMs + Math.round(Math.random() * baseMs * 0.2);

      if (Date.now() + delayMs > deadline) {
        throw new Error(
          `Timed out waiting for scan ${scanId} to finish after ${timeoutMs}ms`
        );
      }
      await sleep(delayMs, opts.signal);
    }
  }

  /** Compare what `head` depends on with the commit where it left `base`. */
  async requestDependencyCheck(
    body: DependencyCheckRequest
  ): Promise<DependencyCheck> {
    const res = await this.http.POST("/projects/{projectId}/dependency-checks", {
      params: { path: this.path },
      body,
    });
    return unwrap(res).check;
  }

  async getDependencyCheck(checkId: string): Promise<DependencyCheck> {
    const res = await this.http.GET(
      "/projects/{projectId}/dependency-checks/{checkId}",
      { params: { path: { ...this.path, checkId } } }
    );
    return unwrap(res).check;
  }

  /**
   * Request a dependency check and wait for its answer. A result whose
   * `outcome` is `unknown` means zkao could not tell, not that nothing changed.
   */
  async checkDependencies(
    body: DependencyCheckRequest,
    opts: WaitForDependencyCheckOptions = {}
  ): Promise<DependencyCheck> {
    const timeoutMs = opts.timeoutMs ?? 10 * 60 * 1000;
    const deadline = Date.now() + timeoutMs;
    let check = await this.requestDependencyCheck(body);
    for (let attempt = 0; check.status === "PENDING" && check.id; attempt++) {
      const delayMs = Math.min(15_000, Math.round(2000 * 1.3 ** attempt));
      if (Date.now() + delayMs > deadline) {
        throw new Error(
          `Timed out waiting for dependency check ${check.id} after ${timeoutMs}ms`
        );
      }
      await sleep(delayMs, opts.signal);
      throwIfAborted(opts.signal);
      const res = await this.http.GET(
        "/projects/{projectId}/dependency-checks/{checkId}",
        {
          params: { path: { ...this.path, checkId: check.id } },
          signal: opts.signal,
        }
      );
      if (res.response.status !== 429) {
        check = unwrap(res).check;
      }
    }
    return check;
  }

  async recommendScanBudget(
    body: ScanBudgetRecommendationRequest
  ): Promise<ScanBudgetRecommendation> {
    const res = await this.http.POST(
      "/projects/{projectId}/scans/budget-recommendation",
      {
        params: { path: this.path },
        body,
      }
    );
    return unwrap(res);
  }

  async launchScan(body: LaunchScanRequest): Promise<LaunchScanResult> {
    const res = await this.http.POST("/projects/{projectId}/scans", {
      params: { path: this.path },
      body,
    });
    return unwrap(res);
  }

  /** Resume budget-stopped triage. Reuse the key and budget when retrying. */
  async resumeTriage(
    scanId: string,
    body: ResumeTriageRequest,
    opts: { idempotencyKey: string }
  ): Promise<ResumeTriageResult> {
    const res = await this.http.POST("/projects/{projectId}/scans/{scanId}/triage/resume", {
      params: {
        path: { ...this.path, scanId },
        header: { "Idempotency-Key": opts.idempotencyKey },
      },
      body,
    });
    return unwrap(res);
  }

  async getRegressionTestReadiness(findingId: string): Promise<RegressionTestReadiness> {
    return unwrap(await this.http.GET("/projects/{projectId}/findings/{findingId}/regression-tests/readiness", {
      params: { path: { ...this.path, findingId } },
    }));
  }

  async listRegressionTests(findingId: string): Promise<RegressionTestRun[]> {
    return unwrap(await this.http.GET("/projects/{projectId}/findings/{findingId}/regression-tests", {
      params: { path: { ...this.path, findingId } },
    })).runs;
  }

  /** Request one paid attempt. Reuse the same key, budget and branch after an uncertain response. */
  async createRegressionTest(
    findingId: string,
    body: CreateRegressionTestRequest,
    opts: { idempotencyKey: string }
  ): Promise<CreateRegressionTestResult> {
    return unwrap(await this.http.POST("/projects/{projectId}/findings/{findingId}/regression-tests", {
      params: {
        path: { ...this.path, findingId },
        header: { "Idempotency-Key": opts.idempotencyKey },
      },
      body,
    }));
  }

  async getRegressionTest(findingId: string, runId: string): Promise<RegressionTestRun> {
    return unwrap(await this.http.GET("/projects/{projectId}/findings/{findingId}/regression-tests/{runId}", {
      params: { path: { ...this.path, findingId, runId } },
    }));
  }

  /** Retry publication of the saved test without funding another generation attempt. */
  async retryRegressionTestPublication(findingId: string, runId: string): Promise<RegressionTestRun> {
    return unwrap(await this.http.POST("/projects/{projectId}/findings/{findingId}/regression-tests/{runId}/retry-publication", {
      params: { path: { ...this.path, findingId, runId } },
    }));
  }

  async getTriageRun(scanId: string, runId: string): Promise<TriageRun> {
    const res = await this.http.GET("/projects/{projectId}/scans/{scanId}/triage/runs/{runId}", {
      params: { path: { ...this.path, scanId, runId } },
    });
    return unwrap(res).run;
  }

  /** Wait for one run. Read scan.triage afterward to check result completeness. */
  async waitForTriageRun(
    scanId: string,
    runId: string,
    opts: WaitForTriageRunOptions = {}
  ): Promise<TriageRun> {
    const intervalMs = opts.intervalMs ?? 5000;
    const maxIntervalMs = opts.maxIntervalMs ?? 30_000;
    const timeoutMs = opts.timeoutMs ?? 60 * 60 * 1000;
    const deadline = Date.now() + timeoutMs;

    for (let attempt = 0; ; attempt++) {
      throwIfAborted(opts.signal);
      const res = await this.http.GET("/projects/{projectId}/scans/{scanId}/triage/runs/{runId}", {
        params: { path: { ...this.path, scanId, runId } },
        signal: opts.signal,
      });
      const retryAfterMs = parseRetryAfterMs(res.response.headers.get("retry-after"));
      if (res.response.status !== 429) {
        const run = unwrap(res).run;
        if (run.status === "COMPLETED" || run.status === "FAILED" || run.status === "CANCELLED") {
          return run;
        }
        opts.onPoll?.(run);
      }
      const backoffMs = Math.min(maxIntervalMs, Math.round(intervalMs * 1.5 ** attempt));
      const baseMs = retryAfterMs ?? backoffMs;
      const delayMs = baseMs + Math.round(Math.random() * baseMs * 0.2);
      if (Date.now() + delayMs > deadline) {
        throw new Error(`Timed out waiting for triage run ${runId} to finish after ${timeoutMs}ms`);
      }
      await sleep(delayMs, opts.signal);
    }
  }

  /**
   * Cancel a running or queued scan. Signals in-flight jobs to stop, marks the
   * scan CANCELLED, and releases its reserved credits. A scan already in a
   * terminal COMPLETED/FAILED state cannot be cancelled.
   */
  async cancelScan(scanId: string): Promise<CancelScanResult> {
    const res = await this.http.POST("/projects/{projectId}/scans/{scanId}/cancel", {
      params: { path: { ...this.path, scanId } },
    });
    return unwrap(res);
  }

  async publishScan(
    scanId: string,
    opts: { withPassword?: boolean } = {}
  ): Promise<PublishArtifactResult> {
    const res = await this.http.POST("/projects/{projectId}/scans/{scanId}/publish", {
      params: { path: { ...this.path, scanId } },
      body: { withPassword: opts.withPassword },
    });
    return unwrap(res);
  }

  /**
   * Record a zkSecurity audit report on the project as a manual audit: a
   * completed scan whose findings are pre-confirmed. Requires the `admin`
   * scope, which only a zkao site admin can grant; any other token gets 404.
   */
  async createManualAudit(body: ManualAuditRequest): Promise<ManualAuditResult> {
    return this.postUntyped<ManualAuditResult>("/manual-audits", body);
  }

  // --- Advisories ---------------------------------------------------------

  /**
   * The project's coordinated-disclosure advisories, newest first.
   */
  async listAdvisories(
    opts: { page?: number; limit?: number; status?: AdvisoryStatus } = {}
  ): Promise<Paginated<Advisory>> {
    const res = await this.http.GET("/projects/{projectId}/advisories", {
      params: {
        path: this.path,
        query: { page: opts.page, limit: opts.limit, status: opts.status },
      },
    });
    return unwrap(res);
  }

  /**
   * One advisory, the software it concerns, the versions it affects, and the
   * notices planned for it.
   *
   * `software` is what decides the audience: a contact is notified about an
   * advisory only when they run some of it. `affected` is a separate statement
   * about versions, and is often empty.
   *
   * A notice the plan is holding back carries `blockedReason`. The commonest
   * one is that no affected range names a fixed version, which only the people
   * who shipped the release can supply.
   */
  async getAdvisory(publicId: string): Promise<AdvisoryDetail> {
    const res = await this.http.GET(
      "/projects/{projectId}/advisories/{publicId}",
      { params: { path: { ...this.path, publicId } } }
    );
    return unwrap(res).advisory;
  }

  /**
   * Record which versions this advisory affects.
   *
   * Replaces the whole set, so send what is affected now rather than a patch.
   * `fixedIn` is the point: a patch notice stays blocked until some range
   * names a fixed version, and only the people who shipped the release know
   * it.
   *
   * Versions only. A range may name only software already on the advisory's
   * `software`, and anything else is a 400: which software an advisory
   * concerns decides who hears about it, and that is its own statement made
   * in the app.
   *
   * This call never sends anything. It records versions and recomputes the
   * plan; when an eligible notice is actually sent is the programme's
   * business.
   */
  async replaceAdvisoryAffected(
    publicId: string,
    affected: AdvisoryAffectedInput[]
  ): Promise<AdvisoryDetail> {
    const res = await this.http.PUT(
      "/projects/{projectId}/advisories/{publicId}/affected",
      {
        params: { path: { ...this.path, publicId } },
        body: { affected },
      }
    );
    return unwrap(res).advisory;
  }

  /**
   * The programme's advisory contacts, oldest first.
   *
   * Needs `contacts:read`, which is held apart from `read`: this list is other
   * people's work addresses and the record of who learns about a vulnerability
   * before the public does. `software` on each row is what notices are matched
   * on. A project with no security programme reads as an empty list.
   */
  async listAdvisoryContacts(
    opts: {
      page?: number;
      limit?: number;
      tier?: ContactTier;
      status?: ContactStatus;
    } = {}
  ): Promise<Paginated<AdvisoryContact>> {
    const res = await this.http.GET(
      "/projects/{projectId}/advisory-contacts",
      {
        params: {
          path: this.path,
          query: {
            page: opts.page,
            limit: opts.limit,
            tier: opts.tier,
            status: opts.status,
          },
        },
      }
    );
    return unwrap(res);
  }

  /**
   * Put one address on the programme's advisory contact list.
   *
   * `software` says which of the project's repositories this contact runs, and
   * is required: it is what every notice is matched on, so a contact who runs
   * nothing is told nothing.
   *
   * The contact starts `PENDING_VERIFICATION`, and an unconfirmed address
   * receives nothing embargoed. Nothing is emailed by this call: the
   * confirmation mail is sent from the app.
   */
  async addAdvisoryContact(
    contact: AdvisoryContactInput
  ): Promise<AdvisoryContact> {
    const res = await this.http.POST("/projects/{projectId}/advisory-contacts", {
      params: { path: this.path },
      body: contact,
    });
    return unwrap(res).contact;
  }

  // --- Incoming reports ---------------------------------------------------

  /**
   * File a vulnerability report against one of the programme's repositories.
   *
   * Requires the `reports:write` scope. Send prose: this is read and split
   * into claims for you, so write it for a reader rather than as fields.
   *
   * Comes back with `intakeState: "PENDING"`, because the reading is queued.
   * {@link investigateReport} refuses the report until that reaches
   * `COMPLETE`, so poll {@link listReports} before asking for one.
   *
   * Idempotent on content: the same title and body against the same
   * repository name the same report, so a retry after a timeout returns the
   * original rather than filing a second copy.
   */
  async submitReport(
    repositoryId: string,
    report: SubmitReportRequest
  ): Promise<SubmitReportResult> {
    const res = await this.http.POST(
      "/projects/{projectId}/repositories/{repositoryId}/reports",
      {
        params: { path: { ...this.path, repositoryId } },
        body: report,
      }
    );
    return unwrap(res);
  }

  /**
   * Reports the programme has received, newest first.
   *
   * `publicId` is what {@link investigateReport} takes. `intakeState` says
   * whether a report has been read and split into claims yet: an
   * investigation waits for `COMPLETE`.
   */
  async listReports(
    opts: { page?: number; limit?: number; status?: ReportStatus } = {}
  ): Promise<Paginated<Report>> {
    const res = await this.http.GET("/projects/{projectId}/reports", {
      params: {
        path: this.path,
        query: { page: opts.page, limit: opts.limit, status: opts.status },
      },
    });
    return unwrap(res);
  }

  /**
   * Check an incoming vulnerability report against the code.
   *
   * Requires the `scans:launch` scope. The report's claims are each checked
   * against the repository, deduplicated against the findings already
   * confirmed there, and given a proof of concept where one can be written.
   * Returns at once with the scan doing the work: poll {@link getScan} and
   * then read its findings.
   *
   * Idempotent. A report already under investigation comes back with the
   * existing scan and `claimsQueued: null`, so a retry costs nothing.
   */
  async investigateReport(publicId: string): Promise<InvestigateReportResult> {
    const res = await this.http.POST(
      "/projects/{projectId}/reports/{publicId}/investigate",
      { params: { path: { ...this.path, publicId } } }
    );
    return unwrap(res);
  }

  // --- Findings -----------------------------------------------------------

  async listFindings(
    opts: { page?: number; limit?: number; scanId?: string } = {}
  ): Promise<Paginated<Finding>> {
    const res = await this.http.GET("/projects/{projectId}/findings", {
      params: {
        path: this.path,
        query: { page: opts.page, limit: opts.limit, scanId: opts.scanId },
      },
    });
    return unwrap(res);
  }

  /**
   * Full detail of many findings in one call: a scan's, a set of ids or `ZK-`
   * labels (at most 50), or both. Returns the findings shown in the app.
   * Requested ids that matched nothing come back in `missing`.
   */
  async listFindingDetails(
    opts: { page?: number; limit?: number; scanId?: string; ids?: string[] } = {}
  ): Promise<FindingDetailsPage> {
    const res = await this.http.GET("/projects/{projectId}/findings/details", {
      params: {
        path: this.path,
        query: {
          page: opts.page,
          limit: opts.limit,
          scanId: opts.scanId,
          ids: opts.ids?.join(","),
        },
      },
    });
    return unwrap(res);
  }

  async getFinding(findingId: string): Promise<FindingDetail> {
    const res = await this.http.GET("/projects/{projectId}/findings/{findingId}", {
      params: { path: { ...this.path, findingId } },
    });
    return unwrap(res).finding;
  }

  async addFindingNote(findingId: string, content: string): Promise<{ noteId: string; findingId: string }> {
    const res = await this.http.POST("/projects/{projectId}/findings/{findingId}/notes", {
      params: { path: { ...this.path, findingId } },
      body: { content },
    });
    return unwrap(res);
  }

  async pinFindingNote(
    findingId: string,
    noteId: string,
    kind: "resolution" = "resolution"
  ): Promise<{ findingId: string; noteId: string | null }> {
    const res = await this.http.POST(
      "/projects/{projectId}/findings/{findingId}/notes/{noteId}/pin",
      { params: { path: { ...this.path, findingId, noteId } }, body: { kind } }
    );
    return unwrap(res);
  }

  async setFindingSeverity(
    findingId: string,
    severity: Severity | null
  ): Promise<{ findingId: string; userSeverity?: Severity | null; effectiveSeverity: Severity }> {
    const res = await this.http.PATCH("/projects/{projectId}/findings/{findingId}/severity", {
      params: { path: { ...this.path, findingId } },
      body: { severity },
    });
    return unwrap(res);
  }

  /**
   * Change a finding's resolution status (requires the `findings:write` scope).
   *
   * `note` attaches free text in the same call. `reason` picks a catalog code
   * instead, recorded as a generated comment; the codes offered depend on the
   * status, and a code from another status is rejected with 400. A `note` takes
   * precedence: pass one or the other. Both are ignored for the open statuses
   * (`NOT_STARTED`, `IN_PROGRESS`).
   */
  async setFindingResolution(
    findingId: string,
    resolutionStatus: ResolutionStatus,
    opts: { note?: ChangeNote; reason?: ResolutionReason } = {}
  ): Promise<{ findingId: string; resolutionStatus: ResolutionStatus }> {
    const res = await this.http.PATCH("/projects/{projectId}/findings/{findingId}/resolution", {
      params: { path: { ...this.path, findingId } },
      body: { resolutionStatus, note: opts.note, reason: opts.reason },
    });
    return unwrap(res);
  }

  /**
   * Replace a finding's AI triage verdict (requires the `findings:write`
   * scope). Setting the AI's own verdict again clears the override. A note is
   * added as a comment.
   */
  async overrideFindingTriage(
    findingId: string,
    triageStatus: "CONFIRMED" | "FALSE_POSITIVE",
    opts: { note?: string } = {}
  ): Promise<FindingTriageResult> {
    const res = await this.http.PATCH("/projects/{projectId}/findings/{findingId}/triage", {
      params: { path: { ...this.path, findingId } },
      body: { triageStatus, ...(opts.note === undefined ? {} : { note: opts.note }) },
    });
    return unwrap(res);
  }

  async publishFinding(
    findingId: string,
    opts: { noteId?: string; withPassword?: boolean } = {}
  ): Promise<PublishArtifactResult> {
    const res = await this.http.POST("/projects/{projectId}/findings/{findingId}/publish", {
      params: { path: { ...this.path, findingId } },
      body: { noteId: opts.noteId, withPassword: opts.withPassword },
    });
    return unwrap(res);
  }

  // --- Discovery ----------------------------------------------------------

  async listScanPresets(): Promise<ScanPreset[]> {
    const res = await this.http.GET("/projects/{projectId}/scan-presets", {
      params: { path: this.path },
    });
    return unwrap(res).presets;
  }

  // --- Billing ------------------------------------------------------------

  /**
   * Get the project's prepaid credit balance (requires the `read` scope). zkao
   * is pay-as-you-go: `balanceCredits` is the total, `reservedCredits` is held
   * by active scans, and `availableCredits` is what remains for new scans.
   */
  async getBillingBalance(): Promise<BillingBalance> {
    const res = await this.http.GET("/projects/{projectId}/billing/balance", {
      params: { path: this.path },
    });
    return unwrap(res);
  }

  /**
   * List credit-ledger movements for reconciliation (requires the `read`
   * scope). `credits` on each event is signed (negative = spent). Defaults to
   * the last 30 days when `from`/`to` are omitted; the range actually used is
   * echoed back on the response.
   */
  async getBillingUsage(
    opts: { from?: string; to?: string; limit?: number } = {}
  ): Promise<BillingUsage> {
    const res = await this.http.GET("/projects/{projectId}/billing/usage", {
      params: {
        path: this.path,
        query: { from: opts.from, to: opts.to, limit: opts.limit },
      },
    });
    return unwrap(res);
  }

  /**
   * Per-calendar-month (UTC) totals of net credits spent on scans and net
   * credits purchased (requires the `read` scope). Quiet months are returned as
   * zeros; newest month first.
   */
  async getBillingSummary(
    opts: { months?: number } = {}
  ): Promise<UsageMonthSummary[]> {
    const res = await this.http.GET("/projects/{projectId}/billing/summary", {
      params: { path: this.path, query: { months: opts.months } },
    });
    return unwrap(res).months;
  }
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw signal.reason instanceof Error
      ? signal.reason
      : new Error("Aborted");
  }
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) to ms, or null. */
function parseRetryAfterMs(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Promise that resolves after `ms`, or rejects if `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason instanceof Error ? signal.reason : new Error("Aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason instanceof Error ? signal.reason : new Error("Aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
