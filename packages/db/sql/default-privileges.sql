-- Run this once as gauss_ddl (after bootstrap-roles.sql) so tables and
-- sequences created by future migrations are automatically usable by gauss_runtime.

ALTER DEFAULT PRIVILEGES IN SCHEMA public
	GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gauss_runtime;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
	GRANT USAGE, SELECT ON SEQUENCES TO gauss_runtime;
