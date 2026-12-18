export interface StorageBindings {
  provisionerRole: string;
  database: 'postgres';
  targetFingerprint: 'bcfd609e681801d3';
  coreContractSha256: string;
  baselinePolicies?: Readonly<Record<string, string>>;
}
export interface StorageManifest extends StorageBindings {
  baselinePolicies: Record<string, string>;
  version: string;
  sources: { path: string; sha256: string }[];
  contractSha256: string;
  status: 'REQUIRES_FINAL_OWNER_APPROVAL';
  outputSha256: { apply: string; containment: string };
}
export function buildStorageArtifact(
  templateSource: string,
  recoverySource: string,
  bindings: StorageBindings,
): {
  applySql: string;
  containmentSql: string;
  manifest: StorageManifest;
};
