// Pure planner only; never performs Google calls or treats appProperties as a lock.
export type SetupSnapshot = {
  stage: "uninitialized" | "detecting" | "folder_known" | "sheet_known" | "schema_ready" | "ready";
  pointer?: { id: string; status: "accessible" | "missing" | "inaccessible" | "trashed"; bindingMatches: boolean };
  ambiguity?: boolean;
  candidates?: { id: string; bindingMatches: boolean }[];
  discoveryComplete?: boolean;
  folderId?: string;
  sheetId?: string;
  schemaValid?: boolean;
  version?: number;
};
export function planSetup(snapshot: SetupSnapshot) {
  if (snapshot.ambiguity) return { action: "blocked", reason: "SETUP_AMBIGUOUS" };
  if (snapshot.pointer) {
    if (snapshot.pointer.status !== "accessible") return { action: "blocked", reason: snapshot.pointer.status };
    if (!snapshot.pointer.bindingMatches) return { action: "blocked", reason: "ACCOUNT_MISMATCH" };
    if (!snapshot.schemaValid || snapshot.version !== 1) return { action: "blocked", reason: "SCHEMA_REPAIR_REQUIRED" };
    return { action: "ready", sheetId: snapshot.pointer.id };
  }
  if (snapshot.sheetId) {
    if (snapshot.stage === "sheet_known") return { action: "initialize_missing_schema", sheetId: snapshot.sheetId };
    if (!snapshot.schemaValid || snapshot.version !== 1) return { action: "blocked", reason: "SCHEMA_REPAIR_REQUIRED" };
    return { action: "verify_and_bind", sheetId: snapshot.sheetId };
  }
  if (!snapshot.discoveryComplete) return { action: "search_all_pages" };
  const candidates = snapshot.candidates ?? [];
  if (candidates.length > 1) return { action: "blocked", reason: "MULTIPLE_CANDIDATES" };
  if (candidates.length === 1) return candidates[0].bindingMatches ? { action: "verify_candidate", sheetId: candidates[0].id } : { action: "blocked", reason: "ACCOUNT_MISMATCH" };
  if (!snapshot.folderId) return { action: "create_folder_with_marker" };
  return { action: "create_native_sheet_once_with_marker", folderId: snapshot.folderId };
}
export async function collectDiscovery<T>(fetchPage: (token?: string) => Promise<{ files: T[]; nextPageToken?: string }>) {
  const items: T[] = [], seen = new Set<string>();
  let token: string | undefined;
  do {
    const page = await fetchPage(token); items.push(...page.files); token = page.nextPageToken;
    if (token && seen.has(token)) throw new Error("DEPENDENCY_UNAVAILABLE");
    if (token) seen.add(token);
  } while (token);
  return items;
}
