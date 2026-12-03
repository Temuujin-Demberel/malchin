-- Privileged operator role changes invalidate sessions and outstanding email
-- tokens atomically, including the first administrator bootstrap. The external
-- change record must identify the Cloudflare operator who executed the SQL.
CREATE TRIGGER revoke_credentials_on_role_change AFTER UPDATE OF role ON users
WHEN NEW.role!=OLD.role BEGIN
 DELETE FROM sessions WHERE user_id=NEW.id;
 DELETE FROM auth_tokens WHERE user_id=NEW.id;
 INSERT INTO audit_events(id,actor_id,action,subject_id)
 VALUES(lower(hex(randomblob(16))),NEW.id,'account.role.'||NEW.role,NEW.id);
END;
