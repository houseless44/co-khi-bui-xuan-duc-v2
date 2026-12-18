export interface BootstrapBindings {
  provisionerRole: string;
  targetFingerprint: string;
  coreContractSha256: string;
  adminSubjectSha256: string;
  adminEmailSha256: string;
  readerSubject: string;
  readerEmailSha256: string;
  staticMediaPaths?: readonly string[];
}
export function buildBootstrapSql(bindings: BootstrapBindings): string;
export function buildBootstrapArtifact(bindings: BootstrapBindings): {
  applySql: string;
  manifest: BootstrapBindings & {
    version: 'bootstrap-0001';
    database: 'postgres';
    staticMediaPaths: string[];
    applySha256: string;
  };
};
