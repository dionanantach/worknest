CREATE TABLE IF NOT EXISTS pw_control.credentials(
  binding text PRIMARY KEY,
  revision bigint NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  encrypted text
);

CREATE TABLE IF NOT EXISTS pw_control.sessions(
  hash text PRIMARY KEY,
  binding text NOT NULL REFERENCES pw_control.credentials(binding),
  created bigint NOT NULL,
  seen bigint NOT NULL
);

CREATE TABLE IF NOT EXISTS pw_control.oauth_pending(
  hash text PRIMARY KEY,
  expires bigint NOT NULL,
  encrypted text NOT NULL
);
