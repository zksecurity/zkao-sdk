# @zksecurity/zkao-manifest

Canonical Zod schemas for repository-side zkao manifests shared between zkao and open-source tools like Kurki (`kurki.dev`):

- **Supply-chain manifest (`map.json` + `local-leads.json`)**: `DependencyMapSchema`, `DependencyEntrySchema`, `MapExplorerObservationSchema`, `LocalLeadSchema`.
- **Audit scope & architecture (`scope.json`)**: `AuditScopeFileSchema`, `AuditScopePhaseSchema`, `AuditScopeGroupSchema`, `AuditScopePeerSchema`, `AuditScopeFlowSchema`.
- **Repository config (`zkao.toml`)**: `ZkaoTomlSchema`.
