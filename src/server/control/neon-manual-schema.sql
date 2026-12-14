ALTER TABLE pw_control.bindings ADD COLUMN IF NOT EXISTS manual_paused boolean NOT NULL DEFAULT false;
