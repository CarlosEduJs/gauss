-- Run this once as the Neon owner (SQL editor or psql) before applying migrations.
-- Replace the two passwords below with strong values and put the resulting
-- connection strings in DATABASE_URL (pooled, gauss_runtime) and
-- DATABASE_MIGRATION_URL (direct, gauss_ddl).
--
-- Neon roles created from the dashboard may default to BYPASSRLS. This script
-- enforces NOBYPASSRLS when the executing role has ADMIN on the target roles.

DO $$
BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_ddl') THEN
		EXECUTE 'CREATE ROLE gauss_ddl LOGIN PASSWORD ''TROQUE_SENHA_DDL'' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS';
	END IF;

	IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		EXECUTE 'CREATE ROLE gauss_runtime LOGIN PASSWORD ''TROQUE_SENHA_RUNTIME'' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS';
	END IF;
END
$$;

DO $$
BEGIN
	ALTER ROLE gauss_ddl NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
	ALTER ROLE gauss_runtime NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
EXCEPTION
	WHEN insufficient_privilege THEN
		RAISE NOTICE 'Could not alter roles; if they already existed with BYPASSRLS, recreate them from the Neon console.';
END
$$;

DO $$
BEGIN
	EXECUTE format(
		'GRANT CONNECT ON DATABASE %I TO gauss_ddl, gauss_runtime',
		current_database()
	);
	EXECUTE format(
		'GRANT CREATE ON DATABASE %I TO gauss_ddl',
		current_database()
	);
END
$$;

GRANT USAGE, CREATE ON SCHEMA public TO gauss_ddl;
GRANT USAGE ON SCHEMA public TO gauss_runtime;
