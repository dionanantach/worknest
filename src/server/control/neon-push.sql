-- Technical device routing and delivery receipts only. No task titles, dates or content.
CREATE TABLE IF NOT EXISTS pw_control.push_subscriptions(
 endpoint_hash text PRIMARY KEY CHECK(length(endpoint_hash)=64),
 binding text NOT NULL REFERENCES pw_control.credentials(binding) ON DELETE CASCADE,
 session_hash text NOT NULL REFERENCES pw_control.sessions(hash) ON DELETE CASCADE,
 encrypted text,
 version integer NOT NULL CHECK(version>0),
 active boolean NOT NULL DEFAULT true,
 activated_at bigint NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
-- STATEMENT
CREATE INDEX IF NOT EXISTS push_binding ON pw_control.push_subscriptions(binding) WHERE active;
-- STATEMENT
CREATE TABLE IF NOT EXISTS pw_control.push_mutations(
 session_hash text NOT NULL REFERENCES pw_control.sessions(hash) ON DELETE CASCADE,
 operation uuid NOT NULL,
 request_hash text NOT NULL,
 status integer NOT NULL,
 version integer,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(session_hash,operation)
);
-- STATEMENT
CREATE TABLE IF NOT EXISTS pw_control.push_deliveries(
 endpoint_hash text NOT NULL REFERENCES pw_control.push_subscriptions(endpoint_hash) ON DELETE CASCADE,
 event_hash text NOT NULL,
 stage text NOT NULL CHECK(stage IN ('submitted','accepted','rejected','unknown')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(endpoint_hash,event_hash)
);
-- STATEMENT
CREATE OR REPLACE FUNCTION pw_control.mutate_push(b text,s text,e text,enc text,expected integer,enable boolean,o uuid,h text)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE prior pw_control.push_mutations%ROWTYPE; current pw_control.push_subscriptions%ROWTYPE; v integer; result_status integer:=200;
BEGIN
 PERFORM 1 FROM pw_control.sessions WHERE hash=s AND binding=b AND seen>extract(epoch from now())*1000-86400000 AND created>extract(epoch from now())*1000-604800000 FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status',401); END IF;
 SELECT * INTO prior FROM pw_control.push_mutations WHERE session_hash=s AND operation=o;
 IF FOUND THEN
  IF prior.request_hash<>h THEN RETURN jsonb_build_object('status',409,'code','IDEMPOTENCY_MISMATCH'); END IF;
  RETURN jsonb_build_object('status',prior.status,'version',prior.version,'replayed',true);
 END IF;
 -- Across sessions, serialize technical writes for this account as well.
 PERFORM 1 FROM pw_control.credentials WHERE binding=b AND NOT revoked FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status',401); END IF;
 SELECT * INTO current FROM pw_control.push_subscriptions WHERE endpoint_hash=e FOR UPDATE;
 IF FOUND AND current.binding<>b THEN result_status:=409;
 ELSIF coalesce(current.version,0)<>expected THEN result_status:=409;
 ELSIF enable AND (SELECT count(*) FROM pw_control.push_subscriptions WHERE binding=b AND active AND endpoint_hash<>e)>=10 THEN result_status:=422;
 ELSE
  v:=coalesce(current.version,0)+1;
  INSERT INTO pw_control.push_subscriptions(endpoint_hash,binding,session_hash,encrypted,version,active,activated_at)
   VALUES(e,b,s,CASE WHEN enable THEN enc ELSE NULL END,v,enable,(extract(epoch from now())*1000)::bigint)
   ON CONFLICT(endpoint_hash) DO UPDATE SET encrypted=EXCLUDED.encrypted,version=v,active=enable,session_hash=s,activated_at=CASE WHEN pw_control.push_subscriptions.active THEN pw_control.push_subscriptions.activated_at ELSE EXCLUDED.activated_at END,updated_at=now() WHERE pw_control.push_subscriptions.binding=b AND pw_control.push_subscriptions.version=expected RETURNING version INTO v;
  IF NOT FOUND THEN result_status:=409; END IF;
 END IF;
 INSERT INTO pw_control.push_mutations(session_hash,operation,request_hash,status,version) VALUES(s,o,h,result_status,v);
 RETURN jsonb_build_object('status',result_status,'version',v);
END $$;
