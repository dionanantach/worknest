// Preparation only. No production provider/session/repository adapter is wired.
export type Principal = Readonly<{ issuer: "https://accounts.google.com"; subject: string }>;
export type AccountBinding = Readonly<{ principal: Principal; workspaceId: string; spreadsheetId: string; environment: "local" | "test" | "production" }>;
export type MutationMetadata = Readonly<{ operationId: string; requestHash: string; targetId: string; expectedVersion: number; schemaVersion: number }>;
export type TerminalProof = Readonly<{ operationId: string; callerTerminated: true; downstreamTerminal: true; verifiedMarker: boolean }>;
export type JournalState = "pending" | "submitted" | "outcome_unknown" | "committed" | "conflict" | "rejected";
export interface ControlPlane {
  // Must be atomic, durable and account-bound. No payload/title/note fields here.
  reserve(binding: AccountBinding, metadata: MutationMetadata): Promise<{ state: JournalState; existing: boolean }>;
  freeze(binding: AccountBinding, operationId: string): Promise<void>;
  reconcile(binding: AccountBinding, proof: TerminalProof): Promise<JournalState>;
}
export interface SessionRepository {
  // Server implementation must hash an opaque random cookie ID and recheck each request.
  authorize(opaqueId: string, now: number): Promise<Principal | null>;
  revokeAll(principal: Principal): Promise<void>;
}
export interface WorkspaceSchemaRepository {
  inspect(binding: AccountBinding): Promise<{ schemaVersion: number; valid: boolean }>;
  // Live adapter and mutating repositories intentionally absent until S1/S2 pass.
}
