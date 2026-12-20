import { z } from "zod";

export const DeclaredPackageRegistrySchema = z.enum([
  "npm",
  "crates.io",
  "Go",
  "PyPI",
]);
export type DeclaredPackageRegistry = z.infer<
  typeof DeclaredPackageRegistrySchema
>;

export const ZkaoTomlPackageSchema = z.object({
  registry: DeclaredPackageRegistrySchema,
  name: z.string().trim().min(1).max(256),
  path: z.string().trim().min(1).max(512).optional(),
});
export type ZkaoTomlPackage = z.infer<typeof ZkaoTomlPackageSchema>;

export const ZkaoTomlCrowdfundSchema = z.object({
  enabled: z.boolean().optional(),
  disclosure_delay_days: z.number().int().min(0).max(30).optional(),
});
export type ZkaoTomlCrowdfund = z.infer<typeof ZkaoTomlCrowdfundSchema>;

export const ZkaoTomlSchema = z.object({
  packages: z.array(ZkaoTomlPackageSchema).max(50).optional(),
  crowdfund: ZkaoTomlCrowdfundSchema.optional(),
});
export type ZkaoToml = z.infer<typeof ZkaoTomlSchema>;
