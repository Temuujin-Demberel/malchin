CREATE INDEX auth_limits_expiry ON auth_limits(expires_at);
CREATE INDEX auth_tokens_expiry ON auth_tokens(expires_at);
CREATE INDEX audit_events_actor ON audit_events(actor_id,created_at);
