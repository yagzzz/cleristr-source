BEGIN IMMEDIATE;
DROP TABLE IF EXISTS admin_passkey_challenges;
DROP TABLE IF EXISTS admin_passkeys;
DELETE FROM __cleris_migrations WHERE name = '0006_admin_passkeys.sql';
COMMIT;
