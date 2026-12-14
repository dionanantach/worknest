CREATE TABLE IF NOT EXISTS pw_control.drive_connections(
 id uuid PRIMARY KEY,
 owner_binding text NOT NULL,
 source_hash text NOT NULL,
 credential_binding text NOT NULL UNIQUE REFERENCES pw_control.credentials(binding),
 version bigint NOT NULL DEFAULT 1,
 active boolean NOT NULL DEFAULT true,
 last_operation uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_binding,source_hash)
);
-- STATEMENT
CREATE OR REPLACE FUNCTION pw_control.connect_drive_source(b text,s text,h text,k text,e text,r bigint,t bigint,i uuid)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE found_revision bigint; linked record;
BEGIN
 INSERT INTO pw_control.lanes(binding) VALUES('identity:'||b) ON CONFLICT DO NOTHING;
 PERFORM 1 FROM pw_control.lanes WHERE binding='identity:'||b FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM pw_control.bindings WHERE binding=b AND stage='ready') OR NOT EXISTS(SELECT 1 FROM pw_control.sessions z JOIN pw_control.credentials c ON c.binding=z.binding WHERE z.hash=s AND z.binding=b AND NOT c.revoked AND z.created>extract(epoch FROM now())*1000-604800000 AND z.seen>extract(epoch FROM now())*1000-86400000)
 OR EXISTS(SELECT 1 FROM pw_control.lifecycle_operations l WHERE l.binding=b AND (l.phase NOT IN ('done','partial_done','manual_required') OR extract(epoch FROM l.created_at)*1000>=t)) THEN RAISE EXCEPTION 'DRIVE_SESSION_CHANGED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pw_control.drive_connections WHERE owner_binding=b AND source_hash=h AND active) AND (SELECT count(*) FROM pw_control.drive_connections WHERE owner_binding=b AND active)>=5 THEN RAISE EXCEPTION 'DRIVE_SOURCE_LIMIT'; END IF;
 SELECT revision INTO found_revision FROM pw_control.credentials WHERE binding=k FOR UPDATE;
 IF coalesce(found_revision,0)<>r THEN RAISE EXCEPTION 'DRIVE_CONNECTION_CONFLICT'; END IF;
 INSERT INTO pw_control.credentials(binding,revision,revoked,encrypted) VALUES(k,r+1,false,e) ON CONFLICT(binding) DO UPDATE SET revision=excluded.revision,revoked=false,encrypted=excluded.encrypted;
 INSERT INTO pw_control.drive_connections(id,owner_binding,source_hash,credential_binding) VALUES(i,b,h,k) ON CONFLICT(owner_binding,source_hash) DO UPDATE SET active=true,version=pw_control.drive_connections.version+1 RETURNING id,version INTO linked;
 RETURN jsonb_build_object('id',linked.id,'version',linked.version);
END $$;
-- STATEMENT
CREATE OR REPLACE FUNCTION pw_control.remove_drive_source(b text,i uuid,v bigint,o uuid)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE linked pw_control.drive_connections%ROWTYPE;
BEGIN
 INSERT INTO pw_control.lanes(binding) VALUES('identity:'||b) ON CONFLICT DO NOTHING;
 PERFORM 1 FROM pw_control.lanes WHERE binding='identity:'||b FOR UPDATE;
 SELECT * INTO linked FROM pw_control.drive_connections WHERE owner_binding=b AND id=i FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'DRIVE_SOURCE_NOT_FOUND'; END IF;
 IF linked.last_operation=o AND NOT linked.active THEN RETURN true; END IF;
 IF linked.version<>v THEN RAISE EXCEPTION 'DRIVE_CONNECTION_CONFLICT'; END IF;
 UPDATE pw_control.credentials SET revision=revision+1,revoked=true,encrypted=NULL WHERE binding=linked.credential_binding;
 UPDATE pw_control.drive_connections SET active=false,version=version+1,last_operation=o WHERE owner_binding=b AND id=i;
 RETURN true;
END $$;
