import { afterAll, beforeAll, expect, test } from "bun:test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  removePackageScore,
  scorePackage,
  ZkaoApiError,
  ZkaoClient,
  ZkaoOrganizationClient,
} from "../packages/sdk/src/index";

const testsDir = dirname(fileURLToPath(import.meta.url));

let lastRequest: {
  method: string;
  path: string;
  query: Record<string, string>;
  auth: string | null;
  body: unknown;
} | null = null;

let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body =
        request.method === "POST" ? await request.json() : undefined;
      lastRequest = {
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        auth: request.headers.get("authorization"),
        body,
      };
      if (url.pathname === "/api/v1/package-scores" && request.method === "POST") {
        const payload = body as {
          registry: string;
          name: string;
          score: number;
          reason: string;
          version?: string | null;
        };
        if (payload.name === "rate-limited") {
          return Response.json(
            { error: { code: "rate_limited", message: "Too many scores" } },
            { status: 429, headers: { "Retry-After": "45" } }
          );
        }
        return Response.json({
          score: {
            package: {
              registry: payload.registry === "go" ? "Go" : payload.registry,
              name: payload.name,
              url: `https://zkao.io/public/packages/${payload.registry}/${payload.name}`,
            },
            organization: {
              name: "Acme Labs",
              slug: "acme",
              url: "https://zkao.io/public/orgs/acme",
            },
            score: payload.score,
            version: payload.version ?? null,
            reason: payload.reason,
            postedAt: "2026-12-15T18:00:00Z",
          },
        });
      }
      if (
        url.pathname === "/api/v1/package-scores" &&
        request.method === "DELETE"
      ) {
        return Response.json({
          removed: true,
          package: {
            registry: "npm",
            name: url.searchParams.get("name"),
            url: `https://zkao.io/public/packages/npm/${url.searchParams.get("name")}`,
          },
          organization: {
            name: "Acme Labs",
            slug: "acme",
            url: "https://zkao.io/public/orgs/acme",
          },
        });
      }
      return Response.json(
        { error: { code: "not_found", message: "Not found" } },
        { status: 404 }
      );
    },
  });
});

afterAll(() => {
  server.stop(true);
});

test("standalone scorePackage and removePackageScore work without projectId", async () => {
  const baseUrl = `http://127.0.0.1:${server.port}/api/v1`;
  const posted = await scorePackage({
    token: "zkao_org_k_s",
    baseUrl,
    registry: "crates.io",
    name: "curve25519-dalek",
    score: 5,
    version: "4.1.3",
    reason: "Audited and verified",
  });
  expect(posted.score).toBe(5);
  expect(posted.organization.slug).toBe("acme");
  expect(lastRequest).toMatchObject({
    method: "POST",
    path: "/api/v1/package-scores",
    auth: "Bearer zkao_org_k_s",
  });

  const removed = await removePackageScore({
    token: "zkao_org_k_s",
    baseUrl,
    registry: "npm",
    name: "@acme/widget",
  });
  expect(removed.removed).toBe(true);
  expect(lastRequest).toMatchObject({
    method: "DELETE",
    path: "/api/v1/package-scores",
    query: { registry: "npm", name: "@acme/widget" },
  });
});

test("ZkaoClient and ZkaoOrganizationClient expose scorePackage and removePackageScore", async () => {
  const baseUrl = `http://127.0.0.1:${server.port}/api/v1`;
  const proj = new ZkaoClient({
    token: "zkao_proj_k_s",
    projectId: "proj-1",
    baseUrl,
  });
  const posted = await proj.scorePackage({
    registry: "npm",
    name: "@acme/widget",
    score: 4,
    reason: "Solid",
  });
  expect(posted.score).toBe(4);

  const org = new ZkaoOrganizationClient({
    token: "zkao_org_k_s",
    organizationId: "org-1",
    baseUrl,
  });
  const removed = await org.removePackageScore({
    registry: "npm",
    name: "@acme/widget",
  });
  expect(removed.removed).toBe(true);

  await expect(
    proj.scorePackage({
      registry: "npm",
      name: "rate-limited",
      score: 3,
      reason: "Test",
    })
  ).rejects.toThrow(ZkaoApiError);
});

test("CLI packages score and unscore work with token only (no projectId)", async () => {
  const cli = join(testsDir, "..", "packages", "cli", "src", "index.ts");
  const baseUrl = `http://127.0.0.1:${server.port}`;

  const scoreProc = Bun.spawn(
    [
      "bun",
      cli,
      "packages",
      "score",
      "crates.io",
      "curve25519-dalek",
      "--score",
      "5",
      "--package-version",
      "4.1.3",
      "--reason",
      "Reviewed source",
    ],
    {
      env: {
        ...process.env,
        ZKAO_URL: baseUrl,
        ZKAO_API_TOKEN: "zkao_org_k_s",
        ZKAO_PROJECT_ID: "",
      },
      stdout: "pipe",
      stderr: "pipe",
    }
  );
  const scoreOut = await new Response(scoreProc.stdout).text();
  expect(await scoreProc.exited).toBe(0);
  expect(JSON.parse(scoreOut)).toMatchObject({
    score: 5,
    version: "4.1.3",
    organization: { slug: "acme" },
  });

  const unscoreProc = Bun.spawn(
    ["bun", cli, "packages", "unscore", "npm", "@acme/widget"],
    {
      env: {
        ...process.env,
        ZKAO_URL: baseUrl,
        ZKAO_API_TOKEN: "zkao_org_k_s",
        ZKAO_PROJECT_ID: "",
      },
      stdout: "pipe",
      stderr: "pipe",
    }
  );
  const unscoreOut = await new Response(unscoreProc.stdout).text();
  expect(await unscoreProc.exited).toBe(0);
  expect(JSON.parse(unscoreOut)).toMatchObject({
    removed: true,
    organization: { slug: "acme" },
  });
});
