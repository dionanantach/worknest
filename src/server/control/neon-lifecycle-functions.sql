-- Short metadata transactions only; external Google calls NEVER run inside these locks.
CREATE OR REPLACE FUNCTION pw_control.close_local_lifecycle(b text,o uuid,r bigint,e text)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE p text; c pw_control.credentials%ROWTYPE;
BEGIN
 INSERT INTO pw_control.lanes(binding) VALUES('identity:'||b) ON CONFLICT DO NOTHING;
 PERFORM 1 FROM pw_control.lanes WHERE binding='identity:'||b FOR UPDATE;
 SELECT phase INTO p FROM pw_control.lifecycle_operations WHERE binding=b AND operation=o FOR UPDATE;
 IF p IS DISTINCT FROM 'cleanup_terminal' THEN RETURN false; END IF;
 SELECT * INTO c FROM pw_control.credentials WHERE binding=b FOR UPDATE;
 IF FOUND AND NOT c.revoked AND c.revision IS DISTINCT FROM r THEN RETURN false; END IF;
 UPDATE pw_control.credentials SET revision=revision+1,revoked=true,encrypted=NULL WHERE binding IN(SELECT credential_binding FROM pw_control.drive_connections WHERE owner_binding=b);
 UPDATE pw_control.drive_connections SET active=false,version=version+1 WHERE owner_binding=b AND active;
 UPDATE pw_control.credentials SET revision=revision+1,revoked=true,encrypted=NULL WHERE binding=b;
 DELETE FROM pw_control.sessions WHERE binding=b;
 UPDATE pw_control.lifecycle_operations SET phase='local_revoked',encrypted_revoke=coalesce(encrypted_revoke,e),revoke_deadline=coalesce(revoke_deadline,now()+interval '24 hours'),updated_at=now() WHERE binding=b AND operation=o;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION pw_control.purge_local_lifecycle(b text,o uuid)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE a pw_control.lifecycle_operations%ROWTYPE;
BEGIN
 INSERT INTO pw_control.lanes(binding) VALUES('identity:'||b) ON CONFLICT DO NOTHING;
 PERFORM 1 FROM pw_control.lanes WHERE binding='identity:'||b FOR UPDATE;
 SELECT * INTO a FROM pw_control.lifecycle_operations WHERE binding=b AND operation=o FOR UPDATE;
 IF NOT FOUND OR a.phase<>'local_revoked' OR NOT a.backup_scrubbed THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM pw_control.credentials WHERE binding=b AND revoked=false) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM pw_control.lanes WHERE binding IN ('workspace:'||b,'refresh:'||b,'setup:'||b) AND active_operation IS NOT NULL) THEN RETURN false; END IF;
 DELETE FROM pw_control.sessions WHERE binding=b;
 DELETE FROM pw_control.refresh_intents WHERE binding=b;
 DELETE FROM pw_control.external_operations WHERE binding=b;
 DELETE FROM pw_control.bindings WHERE binding=b;
 DELETE FROM pw_control.operations WHERE binding IN ('workspace:'||b,'refresh:'||b,'setup:'||b);
 DELETE FROM pw_control.lanes WHERE binding IN ('workspace:'||b,'refresh:'||b,'setup:'||b) AND active_operation IS NULL;
 DELETE FROM pw_control.drive_connections WHERE owner_binding=b;
 DELETE FROM pw_control.credentials WHERE binding=b AND revoked=true;
 UPDATE pw_control.lifecycle_operations SET phase=CASE WHEN encrypted_revoke IS NULL THEN 'manual_required' ELSE 'revoke_pending' END,encrypted_execution=NULL,updated_at=now() WHERE binding=b AND operation=o;
 RETURN true;
END $$;
