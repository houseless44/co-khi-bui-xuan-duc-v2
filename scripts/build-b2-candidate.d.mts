export const SOURCE_PATHS: readonly string[];

export interface CandidateBindings {
  provisionerRole?: string;
  database?: string;
  targetFingerprint?: string;
}
export interface CandidateManifest {
  version: '0001';
  predecessor: null;
  schema: 'v2';
  provisionerRole: string;
  database: string;
  targetFingerprint: string;
  sources: { path: string; sha256: string }[];
  contractSha256: string;
  status: 'BLOCKED';
  blockers: string[];
  outputSha256: { apply: string; containment: string };
}
export interface CandidateResult {
  applySql: string;
  containmentSql: string;
  manifest: CandidateManifest;
}
export function buildCandidate(
  sources: Readonly<Record<string, string>>,
  bindings?: CandidateBindings,
): CandidateResult;
