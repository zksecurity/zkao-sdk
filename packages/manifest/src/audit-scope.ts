import { z } from "zod";

export const AUDIT_AREA_TIERS = ["critical", "high", "normal", "low"] as const;
export type AuditAreaTier = (typeof AUDIT_AREA_TIERS)[number];

export const AUDIT_SCOPE_PEER_KINDS = [
  "external",
  "datastore",
  "queue",
  "service",
  "runtime",
] as const;
export type AuditScopePeerKind = (typeof AUDIT_SCOPE_PEER_KINDS)[number];

export const AuditScopeLanguageSchema = z.object({
  name: z.string().trim().min(1).max(32),
  lines: z.number().int().nonnegative(),
});
export type AuditScopeLanguage = z.infer<typeof AuditScopeLanguageSchema>;

export const AuditScopeGroupSchema = z.object({
  key: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500).optional(),
  areas: z.array(z.string().trim().min(1).max(64)).min(1),
});
export type AuditScopeGroup = z.infer<typeof AuditScopeGroupSchema>;

export const AuditScopePeerSchema = z.object({
  key: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  kind: z.enum(AUDIT_SCOPE_PEER_KINDS),
  untrusted: z.boolean().optional(),
  description: z.string().trim().min(1).max(500).optional(),
});
export type AuditScopePeer = z.infer<typeof AuditScopePeerSchema>;

export const AuditScopeFlowSchema = z.object({
  from: z.string().trim().min(1).max(64),
  to: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(160),
  boundary: z.boolean().optional(),
});
export type AuditScopeFlow = z.infer<typeof AuditScopeFlowSchema>;

export const AuditScopePhaseSchema = z.object({
  key: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500).optional(),
  tier: z.enum(AUDIT_AREA_TIERS).default("normal"),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  languages: z.array(AuditScopeLanguageSchema).max(12).default([]),
  paths: z.array(z.string().trim().min(1)),
  fileCount: z.number().int().nonnegative().default(0),
  lineCount: z.number().int().nonnegative().default(0),
});
export type AuditScopePhase = z.infer<typeof AuditScopePhaseSchema>;

export const AuditScopeFileSchema = z.object({
  phases: z.array(AuditScopePhaseSchema).min(1),
  groups: z.array(AuditScopeGroupSchema).max(40).default([]),
  peers: z.array(AuditScopePeerSchema).max(40).default([]),
  flows: z.array(AuditScopeFlowSchema).max(120).default([]),
});
export type AuditScopeFile = z.infer<typeof AuditScopeFileSchema>;
