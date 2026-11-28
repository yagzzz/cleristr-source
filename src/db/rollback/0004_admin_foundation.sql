BEGIN IMMEDIATE;
DROP INDEX IF EXISTS audit_created_idx;
DROP TABLE IF EXISTS admin_permission_overrides;
DROP TABLE IF EXISTS admin_role_assignments;
DROP TABLE IF EXISTS admin_roles;
DROP INDEX IF EXISTS event_outbox_pending_idx;
DROP TABLE IF EXISTS event_outbox;
DELETE FROM __cleris_migrations WHERE name = '0004_admin_foundation.sql';
COMMIT;
