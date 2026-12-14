CREATE TABLE IF NOT EXISTS pw_control.refresh_intents(
  binding text NOT NULL REFERENCES pw_control.credentials(binding),
  revision bigint NOT NULL,
  operation uuid NOT NULL,
  PRIMARY KEY(binding,revision)
);
