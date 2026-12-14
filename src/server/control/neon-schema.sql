-- CONTROL METADATA ONLY. No Tasks/Projects/Notes/content or durable command payload.
CREATE SCHEMA IF NOT EXISTS pw_control;
CREATE TABLE IF NOT EXISTS pw_control.lanes(
  binding text PRIMARY KEY,
  active_operation uuid
);
CREATE TABLE IF NOT EXISTS pw_control.operations(
  binding text NOT NULL REFERENCES pw_control.lanes(binding),
  operation uuid NOT NULL,
  request_hash text NOT NULL CHECK(length(request_hash)=64),
  capability_hash text NOT NULL CHECK(length(capability_hash)=64),
  stage text NOT NULL CHECK(stage IN ('pending','submitted','terminal')),
  http_status integer,
  resulting_version integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  terminal_at timestamptz,
  PRIMARY KEY(binding,operation)
);

CREATE OR REPLACE FUNCTION pw_control.claim(b text,o uuid,h text,c text)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE lane pw_control.lanes%ROWTYPE; prior pw_control.operations%ROWTYPE;
BEGIN
  INSERT INTO pw_control.lanes(binding) VALUES(b) ON CONFLICT DO NOTHING;
  SELECT * INTO lane FROM pw_control.lanes WHERE binding=b FOR UPDATE;
  SELECT * INTO prior FROM pw_control.operations WHERE binding=b AND operation=o;
  IF FOUND THEN
    IF prior.request_hash<>h THEN RETURN jsonb_build_object('status','mismatch'); END IF;
    RETURN jsonb_build_object('status',prior.stage,'result',jsonb_build_object('httpStatus',prior.http_status,'resultingVersion',prior.resulting_version));
  END IF;
  IF lane.active_operation IS NOT NULL THEN RETURN jsonb_build_object('status','frozen'); END IF;
  INSERT INTO pw_control.operations(binding,operation,request_hash,capability_hash,stage) VALUES(b,o,h,c,'pending');
  UPDATE pw_control.lanes SET active_operation=o WHERE binding=b;
  RETURN jsonb_build_object('status','claimed');
END $$;

CREATE OR REPLACE FUNCTION pw_control.submit(b text,o uuid,c text)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM pw_control.lanes WHERE binding=b AND active_operation=o FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE pw_control.operations SET stage='submitted' WHERE binding=b AND operation=o AND capability_hash=c AND stage='pending';
  RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION pw_control.finish(b text,o uuid,c text,s integer,v integer)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM pw_control.lanes WHERE binding=b AND active_operation=o FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE pw_control.operations SET stage='terminal',http_status=s,resulting_version=v,terminal_at=now()
    WHERE binding=b AND operation=o AND capability_hash=c AND stage IN ('pending','submitted');
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE pw_control.lanes SET active_operation=NULL WHERE binding=b AND active_operation=o;
  RETURN true;
END $$;
-- Pending/submitted have NO TTL. Retention may remove only terminal metadata later.
