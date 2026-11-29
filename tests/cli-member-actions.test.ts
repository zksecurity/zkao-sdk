import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const cliPath = join(dirname(fileURLToPath(import.meta.url)), "../packages/cli/dist/index.js");
let requests: { method: string; path: string; body: unknown }[] = [];
let storedGuidance: string | null = null;
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const text = await request.text();
      const body = text ? JSON.parse(text) : null;
      requests.push({ method: request.method, path, body });
      if (path.endsWith("/continuous-testing")) {
        return Response.json({ repositoryId: "repo", branch: "main" });
      }
      if (path.endsWith("/continuous-testing/credits")) {
        return Response.json({
          repositoryId: "repo",
          branch: "main",
          warnings: [{
            code: "balance_below_budget",
            message: "Your organization has 2,000 credits available.",
            availableCredits: 2000,
            neededCredits: 6000,
          }],
        });
      }
      if (path.endsWith("/guidance")) {
        return request.method === "GET"
          ? Response.json({ repositoryId: "repo", content: storedGuidance, updatedAt: null })
          : Response.json({
            repositoryId: "repo",
            revisionId: "revision",
            unchanged: false,
            diff: "--- before\n+++ after\n@@ -1,1 +1,1 @@\n-A teammate's edit.\n+Mine.\n",
          });
      }
      if (path.endsWith("/prepare")) {
        return Response.json({ preparing: true });
      }
      if (path.endsWith("/answer")) {
        return Response.json({ questionId: "question", status: "ANSWERED" });
      }
      if (path.endsWith("/agent-questions")) {
        return Response.json({ questions: [] });
      }
      return Response.json({
        findingId: "finding",
        triageStatus: "CONFIRMED",
        previousTriageStatus: "FALSE_POSITIVE",
        noteId: "note",
      });
    },
  });
});

afterAll(() => server.stop(true));

beforeEach(() => {
  requests = [];
  storedGuidance = null;
});

async function cli(...args: string[]) {
  const child = Bun.spawn(["node", cliPath, ...args], {
    env: {
      ...process.env,
      ZKAO_API_TOKEN: "test-token",
      ZKAO_PROJECT_ID: "project",
      ZKAO_URL: server.url.toString(),
      ZKAO_NO_UPDATE_CHECK: "1",
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [status, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { status, stdout, stderr };
}

test("triage overrides the verdict with a note and refuses other verdicts before asking", async () => {
  const done = await cli("findings", "triage", "finding", "confirmed", "--note", "Reproduced.");
  expect(done.status).toBe(0);
  expect(JSON.parse(done.stdout)).toMatchObject({ triageStatus: "CONFIRMED" });
  expect(requests).toEqual([
    {
      method: "PATCH",
      path: "/api/v1/projects/project/findings/finding/triage",
      body: { triageStatus: "CONFIRMED", note: "Reproduced." },
    },
  ]);
  const refused = await cli("findings", "triage", "finding", "untriaged");
  expect(refused.status).toBe(1);
  expect(refused.stderr).toContain("confirmed or false-positive");
  expect(requests).toHaveLength(1);
});

test("questions are listed and answered with an option and a note", async () => {
  expect((await cli("questions", "list")).status).toBe(0);
  const answered = await cli("questions", "answer", "question", "--option", "No", "--note", "Only the parser.");
  expect(answered.status).toBe(0);
  expect(requests).toEqual([
    { method: "GET", path: "/api/v1/projects/project/agent-questions", body: null },
    {
      method: "POST",
      path: "/api/v1/projects/project/agent-questions/question/answer",
      body: { selectedOption: "No", note: "Only the parser." },
    },
  ]);
  const empty = await cli("questions", "answer", "question");
  expect(empty.status).toBe(1);
  expect(empty.stderr).toContain("--option");
  expect(requests).toHaveLength(2);
});

test("prepare plans the given branch, or the scheduled branch when none is given", async () => {
  expect((await cli("continuous", "prepare", "repo", "--branch", "release")).status).toBe(0);
  expect((await cli("continuous", "prepare", "repo")).status).toBe(0);
  expect(requests).toEqual([
    {
      method: "POST",
      path: "/api/v1/projects/project/repositories/repo/continuous-testing/prepare",
      body: { branch: "release" },
    },
    { method: "GET", path: "/api/v1/projects/project/repositories/repo/continuous-testing", body: null },
    {
      method: "POST",
      path: "/api/v1/projects/project/repositories/repo/continuous-testing/prepare",
      body: { branch: "main" },
    },
  ]);
});

test("continuous give sends the credits and the selection, and prints warnings", async () => {
  const given = await cli("continuous", "give", "repo", "--branch", "proofs", "--credits", "6000",
    "--only-analysis", "formal-verification", "--resume");
  expect(given.status).toBe(0);
  expect(given.stderr).toContain("Warning: Your organization has 2,000 credits available.");
  expect(JSON.parse(given.stdout)).toMatchObject({ branch: "main" });
  const missing = await cli("continuous", "give", "repo");
  expect(missing.status).toBe(1);
  expect(requests).toEqual([
    {
      method: "POST",
      path: "/api/v1/projects/project/repositories/repo/continuous-testing/credits",
      body: { branch: "proofs", enabledFeatures: ["formal-verification"], credits: 6000, enabled: true },
    },
  ]);
});

test("continuous adds analyses, replaces the selection, or leaves it alone", async () => {
  const add = await cli("continuous", "on", "repo", "--branch", "release", "--budget", "500",
    "--enable-analysis", "formal-verification", "--enable-analysis", "dependency-analysis");
  expect(add.status).toBe(0);
  const only = await cli("continuous", "set", "repo", "--branch", "release", "--only-analysis", "formal-verification");
  expect(only.status).toBe(0);
  const budget = await cli("continuous", "set", "repo", "--budget", "600");
  expect(budget.status).toBe(0);
  const conflict = await cli("continuous", "set", "repo", "--only-analysis", "bug-hunting",
    "--enable-analysis", "formal-verification");
  expect(conflict.status).toBe(1);
  expect(conflict.stderr).toContain("Choose either --enable-analysis or --only-analysis.");
  const path = "/api/v1/projects/project/repositories/repo/continuous-testing";
  expect(requests).toEqual([
    { method: "PUT", path, body: {
      enabled: true, branch: "release", monthlyBudgetCredits: 500,
      enableFeatures: ["formal-verification", "dependency-analysis"],
    } },
    { method: "PUT", path, body: { branch: "release", enabledFeatures: ["formal-verification"] } },
    { method: "PUT", path, body: { monthlyBudgetCredits: 600 } },
  ]);
});

test("guidance set refuses guidance changed since the caller read it, and writes against that read", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "zkao-cli-")), "guidance.md");
  writeFileSync(file, "Mine.");
  const path = "/api/v1/projects/project/repositories/repo/guidance";
  const read = async () => {
    const result = await cli("guidance", "get", "repo");
    expect(result.status).toBe(0);
    return JSON.parse(result.stdout) as { content: string | null; contentHash: string };
  };

  storedGuidance = "Old.";
  const before = await read();
  expect(before.content).toBe("Old.");
  storedGuidance = "A teammate's edit.";
  const stale = await cli("guidance", "set", "repo", file, "--if-content-hash", before.contentHash);
  expect(stale.status).toBe(1);
  expect(stale.stderr).toContain("Error 409 (conflict): The guidance changed since you read it.");

  const fresh = await read();
  expect(fresh.contentHash).not.toBe(before.contentHash);
  const written = await cli("guidance", "set", "repo", file, "--if-content-hash", fresh.contentHash);
  expect(written.status).toBe(0);
  expect(JSON.parse(written.stdout).diff).toContain("-A teammate's edit.\n+Mine.\n");

  storedGuidance = null;
  const none = await read();
  const cleared = await cli("guidance", "clear", "repo", "--if-content-hash", none.contentHash);
  expect(cleared.status).toBe(0);

  expect(requests.filter((request) => request.method === "PUT")).toEqual([
    { method: "PUT", path, body: { content: "Mine.", expectedContent: "A teammate's edit." } },
    { method: "PUT", path, body: { content: null, expectedContent: null } },
  ]);

  const both = await cli("guidance", "clear", "repo", "--force", "--if-content-hash", none.contentHash);
  expect(both.status).toBe(1);
  expect(both.stderr).toContain("Choose either --force or --if-content-hash.");
  const malformed = await cli("guidance", "clear", "repo", "--if-content-hash", "2026-11-23");
  expect(malformed.status).toBe(1);
  expect(requests).toHaveLength(8);
});

test("reports submit sends the body and reporter, investigate follows, and bad input is refused before asking", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "zkao-cli-")), "report.md");
  writeFileSync(file, "The verifier skips the final pairing check.");
  const filed = await cli("reports", "submit", "repo", "--title", "Pairing check skipped", "--file", file,
    "--severity", "high", "--reporter-name", "Ada", "--reporter-github", "ada");
  expect(filed.status).toBe(0);
  expect((await cli("reports", "investigate", "R-1")).status).toBe(0);
  expect(requests).toEqual([
    {
      method: "POST",
      path: "/api/v1/projects/project/repositories/repo/reports",
      body: {
        title: "Pairing check skipped",
        body: "The verifier skips the final pairing check.",
        claimedSeverity: "HIGH",
        reporter: { name: "Ada", githubLogin: "ada" },
      },
    },
    { method: "POST", path: "/api/v1/projects/project/reports/R-1/investigate", body: null },
  ]);

  const neither = await cli("reports", "submit", "repo", "--title", "t");
  expect(neither.status).toBe(1);
  expect(neither.stderr).toContain("--body or --file");
  const both = await cli("reports", "submit", "repo", "--title", "t", "--body", "b", "--file", file);
  expect(both.status).toBe(1);
  const severity = await cli("reports", "submit", "repo", "--title", "t", "--body", "b", "--severity", "urgent");
  expect(severity.status).toBe(1);
  expect(requests).toHaveLength(2);
});
