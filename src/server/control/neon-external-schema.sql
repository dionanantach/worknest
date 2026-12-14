-- Technical saga pointers only; no filenames, event titles, dates or document payloads.
CREATE TABLE IF NOT EXISTS pw_control.external_operations(
 binding text NOT NULL REFERENCES pw_control.credentials(binding),
 operation uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('upload','calendar')),
 request_hash text NOT NULL CHECK(length(request_hash)=64),
 external_id text,
 entity_id uuid,
 stage text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(binding,operation)
);
