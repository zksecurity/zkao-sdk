import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const cliPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../packages/cli/dist/index.js"
);
let requests: { method: string; path: string; auth: string | null; body: unknown }[] = [];
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const text = await request.text();
      const body = text ? JSON.parse(text) : null;
      requests.push({
        method: request.method,
        path,
        auth: request.headers.get("authorization"),
        body,
      });
      if (path.endsWith("/not-found")) {
        return Response.json(
          { error: { code: "not_found", message: "Not found" } },
          { status: 404 }
        );
      }
      return Response.json({ ok: true, method: request.method, path, body });
    },
  });
});

afterAll(() => server.stop(true));

beforeEach(() => {
  requests = [];
});

async function cli(args: string[], stdinText?: string) {
  const child = Bun.spawn(["node", cliPath, ...args], {
    env: {
      ...process.env,
      ZKAO_API_TOKEN: "test-token",
      ZKAO_PROJECT_ID: "proj_123",
      ZKAO_URL: server.url.toString(),
      ZKAO_NO_UPDATE_CHECK: "1",
    },
    stdin: stdinText !== undefined ? new Response(stdinText) : "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { code, stdout, stderr };
}

test("zkao api sends project-relative POST with --data and prints JSON", async () => {
  const res = await cli([
    "api",
    "POST",
    "/custom-hunts",
    "--data",
    '{"repositoryId":"repo_1","creditBudget":50}',
  ]);
  expect(res.code).toBe(0);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toEqual({
    method: "POST",
    path: "/api/v1/projects/proj_123/custom-hunts",
    auth: "Bearer test-token",
    body: { repositoryId: "repo_1", creditBudget: 50 },
  });
  expect(JSON.parse(res.stdout).ok).toBe(true);
});

test("zkao api supports --input file and --input - (stdin)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "zkao-api-test-"));
  const file = join(dir, "payload.json");
  writeFileSync(file, JSON.stringify({ from: "file" }));

  const fromFile = await cli(["api", "post", "/custom-hunts", "--input", file]);
  expect(fromFile.code).toBe(0);
  expect(requests[0]?.body).toEqual({ from: "file" });

  const fromStdin = await cli(
    ["api", "POST", "/custom-hunts", "--input", "-"],
    JSON.stringify({ from: "stdin" })
  );
  expect(fromStdin.code).toBe(0);
  expect(requests[1]?.body).toEqual({ from: "stdin" });
});

test("zkao api keeps root-scoped paths at the API root", async () => {
  const res = await cli(["api", "GET", "/token"]);
  expect(res.code).toBe(0);
  expect(requests[0]?.path).toBe("/api/v1/token");
  expect(requests[0]?.body).toBeNull();
});

test("zkao api rejects invalid methods, invalid JSON, and surfaces API errors", async () => {
  const badMethod = await cli(["api", "TRACE", "/scans"]);
  expect(badMethod.code).not.toBe(0);

  const badJson = await cli(["api", "POST", "/custom-hunts", "--data", "{bad"]);
  expect(badJson.code).not.toBe(0);

  const notFound = await cli(["api", "GET", "/not-found"]);
  expect(notFound.code).not.toBe(0);
  expect(notFound.stderr).toContain("404");
});

test("zkao scans budget posts sizing options and path rules to budget-recommendation", async () => {
  const res = await cli([
    "scans",
    "budget",
    "--repo",
    "repo_1",
    "--preset",
    "builtin:Max",
    "--cyber",
    "--include-dir",
    "services/enclave",
    "--exclude-dir",
    "services/enclave/tests",
  ]);
  expect(res.code).toBe(0);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toEqual({
    method: "POST",
    path: "/api/v1/projects/proj_123/scans/budget-recommendation",
    auth: "Bearer test-token",
    body: {
      repositoryId: "repo_1",
      presetRef: "builtin:Max",
      cyberMode: true,
      auditScopePaths: [
        { path: "services/enclave", directory: true, included: true },
        { path: "services/enclave/tests", directory: true, included: false },
      ],
    },
  });
});

test("zkao scans launch supports --cyber, path flags, and omitting --budget", async () => {
  const res = await cli([
    "scans",
    "launch",
    "--repo",
    "repo_1",
    "--preset",
    "builtin:Max",
    "--cyber",
    "--include-file",
    "src/lib.rs",
  ]);
  expect(res.code).toBe(0);
  expect(requests).toHaveLength(1);
  expect(requests[0]?.path).toBe("/api/v1/projects/proj_123/scans");
  expect(requests[0]?.body).toEqual({
    repositoryId: "repo_1",
    presetRef: "builtin:Max",
    cyberMode: true,
    branch: null,
    commitHash: null,
    commitMessage: null,
    auditScopePaths: [{ path: "src/lib.rs", directory: false, included: true }],
  });
});
