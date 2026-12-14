CREATE TABLE IF NOT EXISTS pw_control.bindings(
  binding text PRIMARY KEY REFERENCES pw_control.credentials(binding),
  operation uuid NOT NULL,
  workspace uuid NOT NULL,
  folder text,
  attachments text,
  sheet text,
  stage text NOT NULL,
  environment text NOT NULL DEFAULT 'local' CHECK(environment IN ('local','test','production'))
);
