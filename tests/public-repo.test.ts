import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPublicRepo, type PublicRepo } from "../packages/sdk/src/index";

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
        default:
          return Response.json({ error: { code: "not_found", message: "Not found" } }, { status: 404 });
      }
    },
  });
});
afterAll(() => server.stop(true));

async function cli(slug: string, credentials: Record<string, string> = {}) {
  const home = mkdtempSync(join(tmpdir(), "zkao-public-repo-"));
  try {
    const child = Bun.spawn([
      process.execPath, "run", "--no-env-file",
      `--tsconfig-override=${join(testsDir, "tsconfig.cli.json")}`,
      join(testsDir, "../packages/cli/src/index.ts"), "--json-errors", "public", "repo", slug,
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
