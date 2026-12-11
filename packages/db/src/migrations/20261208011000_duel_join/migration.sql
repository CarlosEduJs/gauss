CREATE OR REPLACE FUNCTION app_private.get_duel_for_join(
	p_duel_id uuid
)
RETURNS TABLE (
	id uuid,
	seed integer,
	host_id text,
	question_count integer,
	status public.duel_status,
	started_at timestamptz,
	finished_at timestamptz,
	created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
	IF app_private.current_user_id() IS NULL THEN
		RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
	END IF;

	RETURN QUERY
	SELECT
		d.id,
		d.seed,
		d.host_id,
		d.question_count,
		d.status,
		d.started_at,
		d.finished_at,
		d.created_at
	FROM public.duel d
	WHERE d.id = p_duel_id
	LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION app_private.get_duel_for_join(uuid) FROM PUBLIC;

DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		GRANT EXECUTE ON FUNCTION app_private.get_duel_for_join(uuid) TO gauss_runtime;
	END IF;
END
$$;
