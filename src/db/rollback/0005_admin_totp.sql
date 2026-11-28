BEGIN IMMEDIATE;
UPDATE users SET totp_enabled = 0, totp_secret_encrypted = NULL
WHERE id IN (SELECT user_id FROM admin_totp_state);
DROP TABLE IF EXISTS admin_mfa_sessions;
DROP TABLE IF EXISTS admin_totp_state;
DELETE FROM __cleris_migrations WHERE name = '0005_admin_totp.sql';
COMMIT;
