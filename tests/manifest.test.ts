import { describe, expect, it } from "bun:test";
import {
  AuditScopeFileSchema,
  DependencyMapSchema,
  ZkaoTomlSchema,
} from "../packages/manifest/src/index";

describe("@zksecurity/zkao-manifest", () => {
  it("validates DependencyMapSchema v1", () => {
    const parsed = DependencyMapSchema.parse({
      schemaVersion: 1,
      consumerRepository: "github.com/zksecurity/kurki",
      scannedCommit: "a".repeat(40),
      entries: [
        {
          name: "zod",
          kind: "npm package",
          package: {
            ecosystem: "npm",
            registry: "registry.npmjs.org",
            name: "zod",
            version: "4.1.12",
          },
          cryptography: null,
          consumerEvidence: [
            { path: "package.json", startLine: 1, endLine: 1 },
          ],
          source: {
            repository: "github.com/colinhacks/zod",
            confidence: "high",
            reason: "Canonical source repository",
            evidence: [],
            urls: ["https://registry.npmjs.org/zod"],
          },
          pin: { kind: "tag", value: "v4.1.12" },
          rawPinEvidence: [
            { path: "package.json", startLine: 1, endLine: 1, text: "4.1.12" },
          ],
        },
      ],
      gaps: [],
      explorer: [{ entry: 0, role: "production", dependencies: [] }],
    });
    expect(parsed.entries).toHaveLength(1);
  });

  it("validates AuditScopeFileSchema and ZkaoTomlSchema", () => {
    const scope = AuditScopeFileSchema.parse({
      phases: [{ key: "server", name: "Server", paths: ["apps/server"] }],
      peers: [{ key: "caller", name: "Caller", kind: "external", untrusted: true }],
      flows: [{ from: "caller", to: "server", label: "HTTP", boundary: true }],
    });
    expect(scope.flows[0]?.boundary).toBe(true);

    const toml = ZkaoTomlSchema.parse({
      packages: [{ registry: "npm", name: "kurki" }],
      crowdfund: { enabled: true, disclosure_delay_days: 14 },
    });
    expect(toml.crowdfund?.disclosure_delay_days).toBe(14);
  });
});
