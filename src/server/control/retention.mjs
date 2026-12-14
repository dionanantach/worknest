// Technical metadata only. No deletion of unresolved operation journals or workspace payloads.
export async function expireRevocationEnvelopes(vault,now=Date.now()){
 const rows=await vault.sql`UPDATE pw_control.lifecycle_operations SET encrypted_revoke=NULL,phase=CASE WHEN phase='revoke_pending' THEN 'manual_required' ELSE 'revoke_unknown_expired' END,updated_at=now() WHERE encrypted_revoke IS NOT NULL AND revoke_deadline<=${new Date(now).toISOString()}::timestamptz AND phase IN ('revoke_pending','revoking','revoke_checking') RETURNING operation`;
 return rows.length;
}
export async function maintainControl(vault,{now=Date.now()}={}){
 const instant=new Date(now).toISOString(),cutoff=new Date(now-7*86400000).toISOString(),old=new Date(now-30*86400000).toISOString();
 const expiredRevokes=await expireRevocationEnvelopes(vault,now);
 const result=await vault.sql.transaction([
  vault.sql`DELETE FROM pw_control.sessions WHERE seen<=${now-86400000} OR created<=${now-604800000} RETURNING hash`,
  vault.sql`DELETE FROM pw_control.oauth_pending WHERE expires<=${now} RETURNING hash`,
  vault.sql`DELETE FROM pw_control.rate_buckets WHERE window_start<${now-3600000} RETURNING key_hash`,
  vault.sql`DELETE FROM pw_control.refresh_intents r USING pw_control.operations o WHERE o.binding='refresh:'||r.binding AND o.operation=r.operation AND o.stage='terminal' AND o.terminal_at<${cutoff}::timestamptz RETURNING r.operation`,
  vault.sql`DELETE FROM pw_control.external_operations e USING pw_control.operations o WHERE o.binding='workspace:'||e.binding AND o.operation=e.operation AND o.stage='terminal' AND e.stage IN ('committed','planned') AND e.updated_at<${cutoff}::timestamptz RETURNING e.operation`,
  vault.sql`DELETE FROM pw_control.operations o WHERE o.stage='terminal' AND o.terminal_at<${cutoff}::timestamptz AND NOT EXISTS(SELECT 1 FROM pw_control.lanes l WHERE l.binding=o.binding AND l.active_operation=o.operation) RETURNING o.operation`,
  vault.sql`DELETE FROM pw_control.lanes l USING pw_control.lifecycle_operations a WHERE l.binding='identity:'||a.binding AND l.active_operation IS NULL AND a.phase IN ('done','partial_done','manual_required') AND a.updated_at<${old}::timestamptz AND NOT EXISTS(SELECT 1 FROM pw_control.credentials c WHERE c.binding=a.binding) AND NOT EXISTS(SELECT 1 FROM pw_control.lifecycle_operations newer WHERE newer.binding=a.binding AND newer.updated_at>=${old}::timestamptz) RETURNING l.binding`,
  vault.sql`DELETE FROM pw_control.lifecycle_operations WHERE phase IN ('done','partial_done','manual_required') AND encrypted_revoke IS NULL AND encrypted_execution IS NULL AND updated_at<${old}::timestamptz RETURNING operation`,
 ]);
 return {at:instant,expiredRevokes,sessions:result[0].length,oauthPending:result[1].length,rateBuckets:result[2].length,refreshIntents:result[3].length,terminalExternalJournals:result[4].length,terminalOperations:result[5].length,retiredIdentityGuards:result[6].length,terminalLifecycleReceipts:result[7].length};
}
