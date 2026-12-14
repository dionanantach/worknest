export const schemaVersion = 1;
const audit = ["created_at", "updated_at", "version", "deleted_at", "last_operation_id"];
const columns = (domain: string) => [...domain.split(","), ...audit];
export const headers: Record<string, string[]> = {
  _System: "workspace_id,schema_version,app_namespace,environment,created_at,updated_at,owner_binding,setup_state,migration_id,last_operation_id".split(","),
  Settings: "key,value_json,updated_at,version,last_operation_id".split(","),
  Areas: columns("id,name,description,color,icon,status"),
  Projects: columns("id,area_id,name,description,status,start_date,due_date"),
  Tasks: columns("id,area_id,project_id,title,description,priority,status,start_date,due_date,completed_at,sort_order"),
  Subtasks: columns("id,task_id,title,is_completed,sort_order"),
  Documents: columns("id,area_id,project_id,drive_file_id,name,mime_type,url,source_type,tags_json,is_favorite,availability"),
  Notes: columns("id,area_id,project_id,title,content,is_pinned"),
  DailyLogs: columns("id,date,area_id,project_id,title,activity,result,obstacles,learning"),
  QuickLinks: columns("id,area_id,title,url,icon,sort_order"),
  DailyFocus: columns("id,date,task_id,sort_order"),
  Reflections: columns("id,date,accomplishment,obstacles,next_action"),
  Relations: columns("id,source_type,source_id,target_type,target_id,relation_kind"),
  ActivityLogs: "id,operation_id,entity_type,entity_id,action,timestamp,resulting_version,payload_hash".split(","),
};
export function mapHeaders(tab: string, actual: unknown[]): Map<string, number> {
  const required = headers[tab];
  if (!required || actual.some(v => typeof v !== "string") || new Set(actual).size !== actual.length || required.some(h => !actual.includes(h))) throw new Error("SCHEMA_REPAIR_REQUIRED");
  return new Map((actual as string[]).map((h, i) => [h, i]));
}
export function parseRow(mapping: Map<string, number>, cells: unknown[], tab?: string) {
  if (cells.length > mapping.size) throw new Error("SCHEMA_REPAIR_REQUIRED");
  return Object.fromEntries([...mapping].map(([name, index]) => [name,
    cells[index] === "" || cells[index] === undefined || cells[index] === null
      ? tab === "Notes" && name === "content" ? "" : null
      : cells[index]]));
}
export function validateUuid(value: unknown): value is string { return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
export function buildIdIndex(rows: Record<string, unknown>[]) {
  const index = new Map<string, Record<string, unknown>>(), seen = new Set<string>();
  for (const row of rows) {
    if (!validateUuid(row.id) || seen.has(row.id.toLowerCase()) || !Number.isSafeInteger(row.version) || Number(row.version) < 1) throw new Error("SCHEMA_REPAIR_REQUIRED");
    seen.add((row.id as string).toLowerCase()); index.set(row.id as string, row);
  }
  return index;
}
export function literalCell(value: string | number | boolean | null) {
  if (value === null) return {};
  if (typeof value === "number") { if (!Number.isFinite(value)) throw new Error("VALIDATION"); return { userEnteredValue: { numberValue: value } }; }
  return { userEnteredValue: typeof value === "boolean" ? { boolValue: value } : { stringValue: value } };
}
