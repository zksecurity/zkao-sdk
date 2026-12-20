import { z } from "zod";

export const SUPPORTED_PACKAGE_REGISTRIES = [
  ["npm", "registry.npmjs.org"],
  ["crates.io", "crates.io"],
  ["Go", "proxy.golang.org"],
  ["PyPI", "pypi.org"],
] as const;

export type SupportedEcosystem = (typeof SUPPORTED_PACKAGE_REGISTRIES)[number][0];

export const CommitHashSchema = z
  .string()
  .regex(/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/);

export const GithubRepositorySchema = z
  .string()
  .regex(
    /^github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9._-]{1,100}$/
  );

const lineOfText = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[^\r\n]*$/)
    .regex(/\S/);

const evidencePath = lineOfText(512).refine(
  (value) =>
    !(
      /^[A-Za-z]:/.test(value) ||
      value.includes("\\") ||
      value.includes("\0")
    ) &&
    value.split("/").every((part) => part && part !== "." && part !== ".."),
  "Use a path relative to the consumer repository"
);

export const EvidenceLocationSchema = z
  .strictObject({
    path: evidencePath,
    startLine: z.number().int().positive(),
    endLine: z.number().int().positive(),
  })
  .refine((r) => r.endLine >= r.startLine, "endLine must be >= startLine");
export type EvidenceLocation = z.infer<typeof EvidenceLocationSchema>;

export const RawPinEvidenceSchema = z
  .strictObject({
    path: evidencePath,
    startLine: z.number().int().positive(),
    endLine: z.number().int().positive(),
    text: z.string().min(1).max(4096),
  })
  .refine((r) => r.endLine >= r.startLine, "endLine must be >= startLine");

export const DependencyPackageSchema = z
  .strictObject({
    ecosystem: z.string(),
    registry: z.string(),
    name: lineOfText(256),
    version: lineOfText(256),
  })
  .refine(
    ({ ecosystem, registry }) =>
      SUPPORTED_PACKAGE_REGISTRIES.some(
        ([e, r]) => ecosystem === e && registry === r
      ),
    "Unsupported ecosystem/registry pair"
  );
export type DependencyPackage = z.infer<typeof DependencyPackageSchema>;

const sourceDetails = {
  reason: lineOfText(1024),
  evidence: z.array(EvidenceLocationSchema).max(64),
  urls: z
    .array(
      z
        .string()
        .max(512)
        .regex(/^https:\/\/[^/\\]/)
        .regex(/^[^\s]+$/)
    )
    .max(16)
    .default([]),
};

export const DependencySourceSchema = z.union([
  z.strictObject({
    ...sourceDetails,
    repository: GithubRepositorySchema,
    confidence: z.enum(["low", "medium", "high"]),
  }),
  z.strictObject({
    ...sourceDetails,
    repository: z.null(),
    confidence: z
      .enum(["low", "medium", "high", "unknown"])
      .transform(() => "unknown" as const),
  }),
]);
export type DependencySource = z.infer<typeof DependencySourceSchema>;

export const DependencyPinSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("commit"), value: CommitHashSchema }),
  z.strictObject({
    kind: z.literal("tag"),
    value: z.string().min(1).max(255).regex(/^\S+$/),
  }),
  z.strictObject({
    kind: z.literal("date"),
    value: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.strictObject({ kind: z.literal("none") }),
]);
export type DependencyPin = z.infer<typeof DependencyPinSchema>;

export const DependencyEntrySchema = z
  .strictObject({
    name: lineOfText(256),
    reference: z.string().min(1).max(512).regex(/^\S+$/).optional(),
    kind: lineOfText(80),
    package: DependencyPackageSchema.nullable(),
    cryptography: lineOfText(1024).nullable(),
    consumerEvidence: z.array(EvidenceLocationSchema).min(1).max(64),
    source: DependencySourceSchema,
    forkOf: z
      .strictObject({
        repository: GithubRepositorySchema,
        sharedCommit: z.string().regex(/^[a-f0-9]{40}$/).nullable(),
        reason: lineOfText(1024),
      })
      .nullish(),
    pin: DependencyPinSchema,
    branch: z.string().min(1).max(255).nullish(),
    resolvedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullish(),
    rawPinEvidence: z.array(RawPinEvidenceSchema).max(64),
  })
  .refine(
    ({ source, pin }) => pin.kind !== "tag" || source.repository !== null,
    { path: ["pin"], message: "A tag pin needs a GitHub source repository" }
  )
  .refine(
    (value) => value.pin.kind === "none" || value.rawPinEvidence.length > 0,
    "A pin needs evidence from the repository"
  );
export type DependencyEntry = z.infer<typeof DependencyEntrySchema>;

export const DependencyRoleSchema = z.enum([
  "production",
  "development",
  "transitive",
  "unknown",
]);
export type DependencyRole = z.infer<typeof DependencyRoleSchema>;

export const DependencyFreshnessSchema = z.strictObject({
  checkedAt: z.string().datetime(),
  latestStable: z.string().trim().min(1).max(256),
  latestCompatible: z.string().trim().min(1).max(256).nullable(),
  updateAvailable: z.boolean().nullable(),
});
export type DependencyFreshness = z.infer<typeof DependencyFreshnessSchema>;

export const MapExplorerObservationSchema = z.strictObject({
  entry: z.number().int().nonnegative(),
  role: DependencyRoleSchema.optional(),
  dependencies: z.array(z.number().int().nonnegative()).max(10_000).optional(),
  sourceLines: z.number().int().nonnegative().optional(),
  freshness: DependencyFreshnessSchema.optional(),
});
export type MapExplorerObservation = z.infer<typeof MapExplorerObservationSchema>;

export const DependencyMapSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    consumerRepository: lineOfText(512),
    scannedCommit: CommitHashSchema,
    entries: z.array(DependencyEntrySchema).max(10_000),
    gaps: z.array(lineOfText(1024)).max(10_000),
    explorer: z.array(MapExplorerObservationSchema).max(10_000).optional(),
  })
  .refine(
    (map) =>
      map.gaps.length > 0 ||
      map.entries.every(
        ({ source, pin }) => source.repository !== null && pin.kind !== "none"
      ),
    "Record unresolved sources and pins in gaps"
  );
export type DependencyMap = z.infer<typeof DependencyMapSchema>;

export const LocalLeadCheckTypeSchema = z.enum([
  "unverified-download",
  "remote-script",
  "moving-ref",
  "unpinned-image",
]);

export const LocalLeadSchema = z.strictObject({
  mapEntry: z.number().int().nonnegative(),
  checkType: LocalLeadCheckTypeSchema,
  description: z.string().min(1).max(2048),
  repositoryEvidence: z.array(EvidenceLocationSchema).min(1).max(64),
  rating: z.strictObject({
    level: z.enum(["critical", "high", "medium", "low"]),
    reason: z.string().min(1).max(512),
  }),
});
export type LocalLead = z.infer<typeof LocalLeadSchema>;
