import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getPublicOrg,
  getPublicPackage,
  getPublicPerson,
  getPublicRepo,
  type PublicOrg,
  type PublicPackage,
  type PublicPerson,
  type PublicRepo,
} from "../packages/sdk/src/index";

const testsDir = dirname(fileURLToPath(import.meta.url));
const ref = { host: "github", owner: "acme", repo: "old-name" } as const;
const page: PublicRepo = {
  host: "github",
  owner: "Acme",
  name: "Widgets",
  url: "https://github.com/Acme/Widgets",
  organization: { name: "Acme", proof: "github-app" },
  advisories: [],
  pendingAdvisories: [{ affected: [{ introducedIn: "1.0", fixedIn: null }] }],
  reportUrl: null,
  advisoryApplicationUrl: null,
  securityPolicy: null,
  privateVulnerabilityReporting: null,
  facts: {
    stars: 7, language: null, license: null, defaultBranch: "main",
    archived: false, fork: false, pushedAt: null,
  },
  fetchedAt: "2026-12-12T00:00:00Z",
};
const orgPage: PublicOrg = {
  slug: "acme",
  name: "Acme",
  description: "Security research team.",
  githubAccounts: ["acme"],
  repositories: [{ host: "github", owner: "Acme", name: "Widgets", stars: 7, language: null }],
  shares: [],
  members: [],
  keys: [],
};
const personPage: PublicPerson = {
  username: "alice",
  name: "Alice",
  bio: "Researcher",
  githubLogin: "alice-gh",
  organizations: [{ slug: "acme", name: "Acme" }],
  keys: [],
};
const packagePage: PublicPackage = {
  registry: "npm",
  name: "@acme/widgets",
  url: "https://www.npmjs.com/package/@acme/widgets",
  latestVersion: "1.2.0",
  latestPublishedAt: "2026-12-12T00:00:00Z",
  latestStatus: null,
  license: "MIT",
  versions: [{ version: "1.2.0", publishedAt: "2026-12-12T00:00:00Z", status: null }],
  repository: {
    url: "https://github.com/Acme/Widgets",
    verified: false,
    repo: { host: "github", owner: "Acme", name: "Widgets" },
    organization: { name: "Acme", proof: "github-app" },
    advisoryCount: 0,
    scanCount: 0,
    advisories: [],
    scans: [],
  },
  scores: [],
  fetchedAt: "2026-12-12T00:00:00Z",
};

let server: ReturnType<typeof Bun.serve>;
beforeAll(() => {
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      if (request.method !== "GET" || request.headers.has("authorization")) {
        return new Response(null, { status: 400 });
      }
      switch (new URL(request.url).pathname) {
        case "/api/v1/public/repos/github/acme/old-name":
          return Response.json({ repo: page });
        case "/api/v1/public/repos/github/acme/pending":
          return Response.json(
            { error: { code: "lookup_pending", message: "Try again" } },
            { status: 503, headers: { "Retry-After": "3" } }
          );
        case "/api/v1/public/repos/github/acme/limited":
          return Response.json(
            { error: { code: "rate_limited", message: "Slow down" } },
            { status: 429, headers: { "Retry-After": "60" } }
          );
        case "/api/v1/public/orgs/acme":
          return Response.json({ organization: orgPage });
        case "/api/v1/public/orgs/limited":
          return Response.json(
            { error: { code: "rate_limited", message: "Slow down" } },
            { status: 429, headers: { "Retry-After": "60" } }
          );
        case "/api/v1/public/people/alice":
          return Response.json({ person: personPage });
        case "/api/v1/public/packages/npm/%40acme%2Fwidgets":
        case "/api/v1/public/packages/npm/@acme/widgets":
          return Response.json({ package: packagePage });
        case "/api/v1/public/packages/npm/pending":
          return Response.json(
            { error: { code: "lookup_pending", message: "Try again" } },
            { status: 503, headers: { "Retry-After": "3" } }
          );
        default:
          return Response.json({ error: { code: "not_found", message: "Not found" } }, { status: 404 });
      }
    },
  });
});
afterAll(() => server.stop(true));

async function cliArgs(args: string[], credentials: Record<string, string> = {}) {
  const home = mkdtempSync(join(tmpdir(), "zkao-public-repo-"));
  try {
    const child = Bun.spawn([
      process.execPath, "run", "--no-env-file",
      `--tsconfig-override=${join(testsDir, "tsconfig.cli.json")}`,
      join(testsDir, "../packages/cli/src/index.ts"), "--json-errors", ...args,
    ], {
      env: { HOME: home, ZKAO_NO_UPDATE_CHECK: "1", ZKAO_URL: server.url.toString(), ...credentials },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [status, stdout, stderr] = await Promise.all([
      child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
    ]);
    return { status, stdout, stderr };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

function cli(slug: string, credentials: Record<string, string> = {}) {
  return cliArgs(["public", "repo", slug], credentials);
}

test("public lookups return the host's current name without project credentials", async () => {
  expect(await getPublicRepo({ ...ref, baseUrl: `${server.url}api/v1` })).toEqual(page);
  const result = await cli("github/acme/old-name");
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual(page);
});

test("the CLI never forwards a configured token to a public page", async () => {
  const result = await cli("github/acme/old-name", { ZKAO_API_TOKEN: "secret", ZKAO_PROJECT_ID: "project" });
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual(page);
});

test("public lookups preserve the API's retry delay and distinguish missing pages", async () => {
  const baseUrl = `${server.url}api/v1`;
  await expect(getPublicRepo({ ...ref, baseUrl, repo: "limited" })).rejects.toMatchObject({
    status: 429, code: "rate_limited", retryAfterMs: 60000,
  });
  await expect(getPublicRepo({ ...ref, baseUrl, repo: "missing" })).rejects.toMatchObject({
    status: 404, code: "not_found",
  });
  const pending = await cli("github/acme/pending");
  expect(pending.status).toBe(1);
  expect(pending.stdout).toBe("");
  expect(JSON.parse(pending.stderr).error).toMatchObject({
    status: 503, code: "lookup_pending", retryAfterMs: 3000,
  });
});

test("public org, person, and scoped package lookups work in SDK and CLI without credentials", async () => {
  const baseUrl = `${server.url}api/v1`;
  expect(await getPublicOrg({ slug: "acme", baseUrl })).toEqual(orgPage);
  expect(await getPublicPerson({ username: "alice", baseUrl })).toEqual(personPage);
  expect(await getPublicPackage({ registry: "npm", name: "@acme/widgets", baseUrl })).toEqual(packagePage);

  await expect(getPublicOrg({ slug: "limited", baseUrl })).rejects.toMatchObject({
    status: 429, code: "rate_limited", retryAfterMs: 60000,
  });
  await expect(getPublicPackage({ registry: "npm", name: "pending", baseUrl })).rejects.toMatchObject({
    status: 503, code: "lookup_pending", retryAfterMs: 3000,
  });

  const creds = { ZKAO_API_TOKEN: "secret", ZKAO_PROJECT_ID: "project" };
  const orgOut = await cliArgs(["public", "org", "acme"], creds);
  expect(orgOut.status).toBe(0);
  expect(JSON.parse(orgOut.stdout)).toEqual(orgPage);

  const personOut = await cliArgs(["public", "person", "@alice"], creds);
  expect(personOut.status).toBe(0);
  expect(JSON.parse(personOut.stdout)).toEqual(personPage);

  const pkgOut = await cliArgs(["public", "package", "npm", "@acme/widgets"], creds);
  expect(pkgOut.status).toBe(0);
  expect(JSON.parse(pkgOut.stdout)).toEqual(packagePage);
});
