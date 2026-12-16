import { afterAll, beforeAll, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getContributeBalance,
  removePackageScore,
  scorePackage,
  unlockPackageScores,
  ZkaoApiError,
  ZkaoClient,
  ZkaoOrganizationClient,
} from "../packages/sdk/src/index";

const testsDir = dirname(fileURLToPath(import.meta.url));

const SAMPLE_SIGNALS = [
  {
    polarity: "positive" as const,
    label: "Active maintenance",
    detail: "Regular releases and prompt security patches",
  },
  {
    polarity: "positive" as const,
    label: "Established maintainers",
    detail: "Maintained by well-known cryptography engineers",
  },
];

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
      if (
        url.pathname.startsWith("/api/v1/public/packages/") &&
        request.method === "GET"
      ) {
        return Response.json({
          package: {
            registry: "crates.io",
            name: "curve25519-dalek",
            url: "https://crates.io/crates/curve25519-dalek",
            latestVersion: "4.1.3",
            latestPublishedAt: null,
            latestStatus: null,
            license: "BSD-3-Clause",
            versions: [],
            source: null,
            links: [],
            sourceRepoWidgets: null,
            community: {
              locked: true,
              contributionCount: 1,
              unlockedBy: null,
              unlockCostPoints: 1,
              pointsBalance: 1,
            },
            scores: [],
            averageScore: null,
            fetchedAt: "2026-12-16T00:00:00Z",
          },
        });
      }
      if (
        url.pathname === "/api/v1/public/contribute/challenge" &&
        request.method === "POST"
      ) {
        return Response.json({
          nonce: "a".repeat(64),
          namespace: "zkao.io/contribute/v1",
          origin: `http://127.0.0.1:${server.port}`,
          expiresIn: 300,
        });
      }
      if (
        url.pathname === "/api/v1/public/contribute/auth/ssh" &&
        request.method === "POST"
      ) {
        const { payload, signature } = body as {
          payload: string;
          signature: string;
        };
        if (
          !signature.includes("BEGIN SSH SIGNATURE") ||
          !payload.includes('"action":"ssh_auth"')
        ) {
          return Response.json(
            { error: { code: "unauthorized", message: "Bad SSH signature" } },
            { status: 401 }
          );
        }
        return Response.json({
          token: "zkao_contrib_aaaaaaaaaaaaaaaaaaaaaaaa_" + "b".repeat(64),
          expiresAt: "2027-03-16T00:00:00Z",
          contributor: {
            id: "contrib-1",
            githubId: "42",
            githubLogin: "octocat",
            registered: false,
          },
          pointsBalance: 0,
          registrationUrl: `http://127.0.0.1:${server.port}/auth/signin`,
        });
      }
      if (
        url.pathname === "/api/v1/contribute/balance" &&
        request.method === "GET"
      ) {
        return Response.json({
          actor: {
            kind: "github",
            login: "octocat",
            url: "https://github.com/octocat",
            zkaoProfileUrl: null,
          },
          pointsBalance: 2,
          contributionCount: 3,
          unlockedCount: 4,
          registered: false,
          registrationUrl: `http://127.0.0.1:${server.port}/auth/signin`,
        });
      }
      if (
        url.pathname === "/api/v1/package-scores/unlock" &&
        request.method === "POST"
      ) {
        const payload = body as { registry: string; name: string };
        return Response.json({
          unlocked: true,
          alreadyUnlocked: false,
          costPoints: 1,
          pointsBalance: 1,
          package: {
            registry: payload.registry === "go" ? "Go" : payload.registry,
            name: payload.name,
            url: `https://zkao.io/public/packages/${payload.registry}/${payload.name}`,
          },
          averageScore: 4.5,
          scores: [],
        });
      }
      if (url.pathname === "/api/v1/package-scores" && request.method === "POST") {
        const payload = body as {
          registry: string;
          name: string;
          score: number;
          reason: string;
          signals: typeof SAMPLE_SIGNALS;
          version?: string | null;
        };
        if (payload.name === "rate-limited") {
          return Response.json(
            { error: { code: "rate_limited", message: "Too many scores" } },
            { status: 429, headers: { "Retry-After": "45" } }
          );
        }
        const isContrib = request.headers
          .get("authorization")
          ?.includes("zkao_contrib_");
        return Response.json({
          score: {
            package: {
              registry: payload.registry === "go" ? "Go" : payload.registry,
              name: payload.name,
              url: `https://zkao.io/public/packages/${payload.registry}/${payload.name}`,
            },
            contributor: isContrib
              ? {
                  kind: "github",
                  login: "octocat",
                  url: "https://github.com/octocat",
                  zkaoProfileUrl: null,
                }
              : {
                  kind: "organization",
                  name: "Acme Labs",
                  slug: "acme",
                  url: "https://zkao.io/public/orgs/acme",
                },
            organization: isContrib
              ? null
              : {
                  name: "Acme Labs",
                  slug: "acme",
                  url: "https://zkao.io/public/orgs/acme",
                },
            score: payload.score,
            version: payload.version ?? null,
            reason: payload.reason,
            signals: payload.signals,
            postedAt: "2026-12-16T18:00:00Z",
          },
          pointsAwarded: 1,
          pointsBalance: 1,
          unlocked: true,
          registered: !isContrib,
          registrationUrl: isContrib
            ? `http://127.0.0.1:${server.port}/auth/signin`
            : null,
          averageScore: payload.score,
          communityScores: [],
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
          contributor: {
            kind: "organization",
            name: "Acme Labs",
            slug: "acme",
            url: "https://zkao.io/public/orgs/acme",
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

test("standalone scorePackage, unlockPackageScores, getContributeBalance, and removePackageScore work", async () => {
  const baseUrl = `http://127.0.0.1:${server.port}/api/v1`;
  const posted = await scorePackage({
    token: "zkao_org_k_s",
    baseUrl,
    registry: "crates.io",
    name: "curve25519-dalek",
    score: 5,
    version: "4.1.3",
    reason: "Audited and verified",
    signals: SAMPLE_SIGNALS,
  });
  expect(posted.score.score).toBe(5);
  expect(posted.pointsAwarded).toBe(1);
  expect(posted.unlocked).toBe(true);
  expect(posted.score.organization?.slug).toBe("acme");
  expect(lastRequest).toMatchObject({
    method: "POST",
    path: "/api/v1/package-scores",
    auth: "Bearer zkao_org_k_s",
  });

  const unlocked = await unlockPackageScores({
    token: "zkao_org_k_s",
    baseUrl,
    registry: "crates.io",
    name: "curve25519-dalek",
  });
  expect(unlocked.unlocked).toBe(true);
  expect(unlocked.costPoints).toBe(1);

  const balance = await getContributeBalance({
    token: "zkao_org_k_s",
    baseUrl,
  });
  expect(balance.pointsBalance).toBe(2);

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
    signals: SAMPLE_SIGNALS,
  });
  expect(posted.score.score).toBe(4);
  expect(posted.pointsAwarded).toBe(1);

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
      signals: SAMPLE_SIGNALS,
    })
  ).rejects.toThrow(ZkaoApiError);
});

test("CLI contribute score/unlock/balance and real SSH auth work end to end", async () => {
  const cli = join(testsDir, "..", "packages", "cli", "src", "index.ts");
  const baseUrl = `http://127.0.0.1:${server.port}`;
  const scratchHome = mkdtempSync(join(tmpdir(), "zkao-cli-contrib-"));

  try {
    // Generate a real local SSH key and run `zkao contribute score` with zero token!
    const keyPath = join(scratchHome, "id_ed25519");
    execFileSync("ssh-keygen", ["-t", "ed25519", "-N", "", "-f", keyPath, "-q"]);

    const contribProc = Bun.spawn(
      [
        "bun",
        cli,
        "contribute",
        "score",
        "crates.io",
        "curve25519-dalek",
        "--score",
        "5",
        "--package-version",
        "4.1.3",
        "--reason",
        "Reviewed source and provenance",
        "--signal",
        "positive:Active maintenance:Regular commits and security fixes",
        "--signal",
        "positive:Known maintainers:Established cryptography engineers",
        "--github-login",
        "octocat",
        "--key",
        keyPath,
      ],
      {
        env: {
          ...process.env,
          HOME: scratchHome,
          ZKAO_URL: baseUrl,
          ZKAO_API_TOKEN: "",
          ZKAO_PROJECT_ID: "",
        },
        stdout: "pipe",
        stderr: "pipe",
      }
    );
    const contribOut = await new Response(contribProc.stdout).text();
    const contribErr = await new Response(contribProc.stderr).text();
    expect(await contribProc.exited).toBe(0);
    expect(contribErr).toContain("Authenticated via GitHub SSH key as @octocat");
    expect(contribErr).toContain("zkao login --contributor");
    expect(JSON.parse(contribOut)).toMatchObject({
      pointsAwarded: 1,
      pointsBalance: 1,
      unlocked: true,
      registered: false,
      score: {
        score: 5,
        version: "4.1.3",
        contributor: { kind: "github", login: "octocat" },
      },
    });

    // Subsequent unlock reuses the saved zkao_contrib_ token automatically (no --key needed).
    const unlockProc = Bun.spawn(
      ["bun", cli, "contribute", "unlock", "crates.io", "curve25519-dalek"],
      {
        env: {
          ...process.env,
          HOME: scratchHome,
          ZKAO_URL: baseUrl,
          ZKAO_API_TOKEN: "",
          ZKAO_PROJECT_ID: "",
        },
        stdout: "pipe",
        stderr: "pipe",
      }
    );
    const unlockOut = await new Response(unlockProc.stdout).text();
    expect(await unlockProc.exited).toBe(0);
    expect(JSON.parse(unlockOut)).toMatchObject({
      unlocked: true,
      costPoints: 1,
      pointsBalance: 1,
    });
  } finally {
    rmSync(scratchHome, { recursive: true, force: true });
  }
});
