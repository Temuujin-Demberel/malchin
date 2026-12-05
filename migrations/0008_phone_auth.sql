-- Preserve the account IDs, credentials, verification flags and all child rows.
-- Rename the existing unique login column rather than rebuilding a parent table.
ALTER TABLE users RENAME COLUMN email TO login_identifier;
ALTER TABLE users ADD COLUMN email TEXT GENERATED ALWAYS AS
 (CASE WHEN instr(login_identifier,'@')>0 THEN login_identifier END) VIRTUAL;
ALTER TABLE users ADD COLUMN phone TEXT GENERATED ALWAYS AS
 (CASE WHEN login_identifier GLOB '+976[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' THEN login_identifier END) VIRTUAL;
ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0 CHECK(phone_verified IN (0,1));
CREATE TABLE phone_challenges (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
 code_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 UNIQUE(user_id,purpose)
) STRICT;
CREATE INDEX phone_challenges_expiry ON phone_challenges(expires_at);
CREATE TRIGGER revoke_phone_codes_on_role_change AFTER UPDATE OF role ON users
WHEN NEW.role!=OLD.role BEGIN
 DELETE FROM phone_challenges WHERE user_id=NEW.id;
END;
CREATE TRIGGER revoke_credentials_on_identifier_change AFTER UPDATE OF login_identifier ON users
WHEN NEW.login_identifier!=OLD.login_identifier BEGIN
 UPDATE users SET email_verified=0,phone_verified=0 WHERE id=NEW.id;
 DELETE FROM sessions WHERE user_id=NEW.id;
 DELETE FROM auth_tokens WHERE user_id=NEW.id;
 DELETE FROM phone_challenges WHERE user_id=NEW.id;
END;
