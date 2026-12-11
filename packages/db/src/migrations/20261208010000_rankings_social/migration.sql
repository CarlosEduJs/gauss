CREATE OR REPLACE FUNCTION app_private.get_league_leaderboard(
	p_league public.league,
	p_limit integer,
	p_offset integer
)
RETURNS TABLE (
	user_id text,
	name text,
	handle text,
	league public.league,
	total_points integer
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
		pp.user_id,
		u.name,
		u.handle,
		pp.league,
		pp.total_points
	FROM public.player_profile pp
	INNER JOIN public."user" u ON u.id = pp.user_id
	WHERE pp.league = p_league
		AND u.deleted_at IS NULL
	ORDER BY pp.total_points DESC, pp.user_id ASC
	LIMIT greatest(1, least(coalesce(p_limit, 50), 200))
	OFFSET greatest(0, coalesce(p_offset, 0));
END;
$$;

CREATE OR REPLACE FUNCTION app_private.get_daily_leaderboard(
	p_challenge_id uuid,
	p_limit integer,
	p_offset integer
)
RETURNS TABLE (
	user_id text,
	name text,
	handle text,
	score integer,
	correct_count integer,
	total_count integer,
	total_time_ms integer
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

	IF NOT EXISTS (
		SELECT 1
		FROM public.daily_challenge dc
		WHERE dc.id = p_challenge_id
			AND dc.challenge_date <= current_date
	) THEN
		RAISE EXCEPTION 'daily challenge not available' USING ERRCODE = '42501';
	END IF;

	RETURN QUERY
	SELECT
		dcr.user_id,
		u.name,
		u.handle,
		dcr.score,
		dcr.correct_count,
		dcr.total_count,
		dcr.total_time_ms
	FROM public.daily_challenge_result dcr
	INNER JOIN public."user" u ON u.id = dcr.user_id
	WHERE dcr.daily_challenge_id = p_challenge_id
		AND u.deleted_at IS NULL
	ORDER BY dcr.score DESC, dcr.total_time_ms ASC, dcr.user_id ASC
	LIMIT greatest(1, least(coalesce(p_limit, 50), 200))
	OFFSET greatest(0, coalesce(p_offset, 0));
END;
$$;

CREATE OR REPLACE FUNCTION app_private.get_group_leaderboard(
	p_group_id uuid,
	p_limit integer,
	p_offset integer
)
RETURNS TABLE (
	user_id text,
	name text,
	handle text,
	total_score integer,
	sessions_count integer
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

	IF NOT (app_private.is_admin() OR app_private.is_group_member(p_group_id)) THEN
		RAISE EXCEPTION 'not a group member' USING ERRCODE = '42501';
	END IF;

	RETURN QUERY
	SELECT
		gs.user_id,
		u.name,
		u.handle,
		coalesce(sum(gs.score), 0)::integer AS total_score,
		count(gs.id)::integer AS sessions_count
	FROM public.game_session gs
	INNER JOIN public."user" u ON u.id = gs.user_id
	WHERE gs.study_group_id = p_group_id
		AND u.deleted_at IS NULL
	GROUP BY gs.user_id, u.name, u.handle
	ORDER BY total_score DESC, gs.user_id ASC
	LIMIT greatest(1, least(coalesce(p_limit, 50), 200))
	OFFSET greatest(0, coalesce(p_offset, 0));
END;
$$;

CREATE OR REPLACE FUNCTION app_private.list_group_members(
	p_group_id uuid,
	p_limit integer,
	p_before_joined_at timestamptz,
	p_before_user_id text
)
RETURNS TABLE (
	user_id text,
	name text,
	handle text,
	role public.group_role,
	joined_at timestamptz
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

	IF NOT (app_private.is_admin() OR app_private.is_group_member(p_group_id)) THEN
		RAISE EXCEPTION 'not a group member' USING ERRCODE = '42501';
	END IF;

	RETURN QUERY
	SELECT
		gm.user_id,
		u.name,
		u.handle,
		gm.role,
		gm.joined_at
	FROM public.group_member gm
	INNER JOIN public."user" u ON u.id = gm.user_id
	WHERE gm.study_group_id = p_group_id
		AND u.deleted_at IS NULL
		AND (
			p_before_joined_at IS NULL
			OR gm.joined_at < p_before_joined_at
			OR (gm.joined_at = p_before_joined_at AND gm.user_id < p_before_user_id)
		)
	ORDER BY gm.joined_at DESC, gm.user_id DESC
	LIMIT greatest(1, least(coalesce(p_limit, 20), 101));
END;
$$;

CREATE OR REPLACE FUNCTION app_private.list_group_sessions(
	p_group_id uuid,
	p_limit integer,
	p_before_started_at timestamptz,
	p_before_id uuid
)
RETURNS TABLE (
	id uuid,
	user_id text,
	user_name text,
	mode public.game_mode,
	status public.game_status,
	score integer,
	correct_count integer,
	total_count integer,
	started_at timestamptz,
	finished_at timestamptz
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

	IF NOT (app_private.is_admin() OR app_private.is_group_member(p_group_id)) THEN
		RAISE EXCEPTION 'not a group member' USING ERRCODE = '42501';
	END IF;

	RETURN QUERY
	SELECT
		gs.id,
		gs.user_id,
		u.name AS user_name,
		gs.mode,
		gs.status,
		gs.score,
		gs.correct_count,
		gs.total_count,
		gs.started_at,
		gs.finished_at
	FROM public.game_session gs
	INNER JOIN public."user" u ON u.id = gs.user_id
	WHERE gs.study_group_id = p_group_id
		AND (
			p_before_started_at IS NULL
			OR gs.started_at < p_before_started_at
			OR (gs.started_at = p_before_started_at AND gs.id < p_before_id)
		)
	ORDER BY gs.started_at DESC, gs.id DESC
	LIMIT greatest(1, least(coalesce(p_limit, 21), 101));
END;
$$;

CREATE OR REPLACE FUNCTION app_private.search_public_groups(
	p_query text,
	p_limit integer,
	p_offset integer
)
RETURNS TABLE (
	id uuid,
	name text,
	slug text,
	visibility public.group_visibility,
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
		sg.id,
		sg.name,
		sg.slug,
		sg.visibility,
		sg.created_at
	FROM public.study_group sg
	WHERE sg.visibility = 'public'
		AND (
			coalesce(trim(p_query), '') = ''
			OR sg.name ILIKE '%' || trim(p_query) || '%'
			OR sg.slug ILIKE '%' || trim(p_query) || '%'
		)
	ORDER BY sg.name ASC, sg.created_at DESC
	LIMIT greatest(1, least(coalesce(p_limit, 20), 50))
	OFFSET greatest(0, coalesce(p_offset, 0));
END;
$$;

CREATE OR REPLACE FUNCTION app_private.get_group_by_invite_code(
	p_invite_code text
)
RETURNS TABLE (
	id uuid,
	name text,
	slug text,
	owner_id text,
	invite_code text,
	visibility public.group_visibility,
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
		sg.id,
		sg.name,
		sg.slug,
		sg.owner_id,
		sg.invite_code,
		sg.visibility,
		sg.created_at
	FROM public.study_group sg
	WHERE sg.invite_code = p_invite_code
	LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.add_duel_participant_progress(
	p_duel_id uuid,
	p_score_delta integer,
	p_correct_delta integer,
	p_time_ms integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
	v_user_id text := app_private.current_user_id();
BEGIN
	IF v_user_id IS NULL THEN
		RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
	END IF;

	IF p_score_delta < 0 OR p_correct_delta < 0 OR p_time_ms < 0 THEN
		RAISE EXCEPTION 'invalid duel progress' USING ERRCODE = '22023';
	END IF;

	UPDATE public.duel_participant dp
	SET
		score = dp.score + p_score_delta,
		correct_count = dp.correct_count + p_correct_delta,
		total_time_ms = dp.total_time_ms + p_time_ms
	WHERE dp.duel_id = p_duel_id
		AND dp.user_id = v_user_id;

	IF NOT FOUND THEN
		RAISE EXCEPTION 'not a duel participant' USING ERRCODE = '42501';
	END IF;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.finalize_duel(
	p_duel_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
	v_user_id text := app_private.current_user_id();
	v_status public.duel_status;
	v_participants integer;
	v_finished integer;
	v_winner text;
BEGIN
	IF v_user_id IS NULL THEN
		RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
	END IF;

	IF NOT (
		EXISTS (
			SELECT 1 FROM public.duel d
			WHERE d.id = p_duel_id AND d.host_id = v_user_id
		)
		OR EXISTS (
			SELECT 1 FROM public.duel_participant dp
			WHERE dp.duel_id = p_duel_id AND dp.user_id = v_user_id
		)
	) THEN
		RAISE EXCEPTION 'not a duel participant' USING ERRCODE = '42501';
	END IF;

	SELECT d.status INTO v_status
	FROM public.duel d
	WHERE d.id = p_duel_id
	FOR UPDATE;

	IF v_status IS NULL THEN
		RAISE EXCEPTION 'duel not found' USING ERRCODE = 'P0002';
	END IF;

	IF v_status = 'finished' THEN
		RETURN true;
	END IF;

	SELECT
		count(*)::integer,
		count(*) FILTER (WHERE gs.status = 'finished')::integer
	INTO v_participants, v_finished
	FROM public.duel_participant dp
	INNER JOIN public.game_session gs ON gs.id = dp.game_session_id
	WHERE dp.duel_id = p_duel_id;

	IF v_participants = 0 OR v_finished < v_participants THEN
		RETURN false;
	END IF;

	WITH ranked AS (
		SELECT
			dp.user_id,
			row_number() OVER (
				ORDER BY dp.score DESC, dp.total_time_ms ASC, dp.joined_at ASC, dp.user_id ASC
			) AS rnk
		FROM public.duel_participant dp
		WHERE dp.duel_id = p_duel_id
	)
	UPDATE public.duel_participant dp
	SET rank = ranked.rnk
	FROM ranked
	WHERE dp.duel_id = p_duel_id
		AND dp.user_id = ranked.user_id;

	SELECT dp.user_id INTO v_winner
	FROM public.duel_participant dp
	WHERE dp.duel_id = p_duel_id AND dp.rank = 1
	LIMIT 1;

	UPDATE public.duel d
	SET status = 'finished', finished_at = now()
	WHERE d.id = p_duel_id;

	IF v_winner IS NOT NULL AND EXISTS (
		SELECT 1 FROM public.achievement a WHERE a.code = 'duel_first_win'
	) THEN
		INSERT INTO public.user_achievement (user_id, achievement_code)
		VALUES (v_winner, 'duel_first_win')
		ON CONFLICT (user_id, achievement_code) DO NOTHING;
	END IF;

	RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION app_private.get_league_leaderboard(public.league, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.get_daily_leaderboard(uuid, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.get_group_leaderboard(uuid, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.list_group_members(uuid, integer, timestamptz, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.list_group_sessions(uuid, integer, timestamptz, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.search_public_groups(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.get_group_by_invite_code(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.add_duel_participant_progress(uuid, integer, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.finalize_duel(uuid) FROM PUBLIC;

DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		GRANT EXECUTE ON FUNCTION app_private.get_league_leaderboard(public.league, integer, integer) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.get_daily_leaderboard(uuid, integer, integer) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.get_group_leaderboard(uuid, integer, integer) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.list_group_members(uuid, integer, timestamptz, text) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.list_group_sessions(uuid, integer, timestamptz, uuid) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.search_public_groups(text, integer, integer) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.get_group_by_invite_code(text) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.add_duel_participant_progress(uuid, integer, integer, integer) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.finalize_duel(uuid) TO gauss_runtime;
	END IF;
END
$$;
