-- Control-plane lifecycle metadata only; no productivity payloads.
ALTER TABLE pw_control.sessions ADD COLUMN IF NOT EXISTS authenticated_at bigint;
ALTER TABLE pw_control.bindings ADD COLUMN IF NOT EXISTS lifecycle_operation uuid;
CREATE TABLE IF NOT EXISTS pw_control.lifecycle_operations(
 binding text NOT NULL,
 operation uuid NOT NULL,
 mode text NOT NULL CHECK(mode IN ('disconnect','delete_keep','delete_trash')),
 request_hash text NOT NULL CHECK(length(request_hash)=64),
 receipt_hash text NOT NULL UNIQUE,
 phase text NOT NULL DEFAULT 'planned',
 cleanup_complete boolean NOT NULL DEFAULT false,
 cleanup_code text,
 unknown_tab_count integer NOT NULL DEFAULT 0,
 provider_revoked boolean NOT NULL DEFAULT false,
 encrypted_revoke text,
 encrypted_execution text,
 revoke_deadline timestamptz,
 revoke_attempts integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(binding,operation)
);
CREATE INDEX IF NOT EXISTS lifecycle_pending_revoke ON pw_control.lifecycle_operations(revoke_deadline) WHERE encrypted_revoke IS NOT NULL;
CREATE INDEX IF NOT EXISTS sessions_binding ON pw_control.sessions(binding);
CREATE INDEX IF NOT EXISTS terminal_operation_retention ON pw_control.operations(terminal_at) WHERE stage='terminal';
CREATE INDEX IF NOT EXISTS lifecycle_binding_created ON pw_control.lifecycle_operations(binding,created_at);
CREATE TABLE IF NOT EXISTS pw_control.rate_buckets(
 key_hash text NOT NULL,
 window_start bigint NOT NULL,
 count integer NOT NULL,
 PRIMARY KEY(key_hash,window_start)
);

ALTER TABLE pw_control.lifecycle_operations ADD COLUMN IF NOT EXISTS encrypted_execution text;
ALTER TABLE pw_control.bindings ADD COLUMN IF NOT EXISTS log_cursor integer NOT NULL DEFAULT 1;
ALTER TABLE pw_control.lifecycle_operations ADD COLUMN IF NOT EXISTS backup_scrubbed boolean NOT NULL DEFAULT false;
ALTER TABLE pw_control.lifecycle_operations ADD COLUMN IF NOT EXISTS revoke_attempt uuid;
