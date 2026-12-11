-- Harden RLS: scope policies to the runtime role and close overly broad access.

-- Helpers for operations that must bypass row policies safely.

CREATE OR REPLACE FUNCTION app_private.is_group_member(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT
		EXISTS (
			SELECT 1
			FROM public.group_member gm
			WHERE gm.study_group_id = p_group_id
				AND gm.user_id = app_private.current_user_id()
		)
		OR EXISTS (
			SELECT 1
			FROM public.study_group sg
			WHERE sg.id = p_group_id
				AND sg.owner_id = app_private.current_user_id()
		)
$$;

CREATE OR REPLACE FUNCTION app_private.session_matches_challenge(
	p_session_id uuid,
	p_challenge_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT EXISTS (
		SELECT 1
		FROM public.game_session gs
		WHERE gs.id = p_session_id
			AND gs.daily_challenge_id = p_challenge_id
	)
$$;

CREATE OR REPLACE FUNCTION app_private.award_achievement(
	p_user_id text,
	p_achievement_code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
	IF NOT app_private.is_admin() THEN
		RAISE EXCEPTION 'only admins can award achievements' USING ERRCODE = '42501';
	END IF;

	INSERT INTO public.user_achievement (user_id, achievement_code)
	VALUES (p_user_id, p_achievement_code)
	ON CONFLICT (user_id, achievement_code) DO NOTHING;
END
$$;

CREATE OR REPLACE FUNCTION app_private.join_group(p_invite_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
	v_user_id text := app_private.current_user_id();
	v_group_id uuid;
BEGIN
	IF v_user_id IS NULL THEN
		RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
	END IF;

	SELECT sg.id INTO v_group_id
	FROM public.study_group sg
	WHERE sg.invite_code = p_invite_code;

	IF v_group_id IS NULL THEN
		RETURN NULL;
	END IF;

	INSERT INTO public.group_member (study_group_id, user_id, role)
	VALUES (v_group_id, v_user_id, 'member')
	ON CONFLICT (study_group_id, user_id) DO NOTHING;

	RETURN v_group_id;
END
$$;

REVOKE ALL ON FUNCTION app_private.session_matches_challenge(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.award_achievement(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.join_group(text) FROM PUBLIC;

DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		GRANT EXECUTE ON FUNCTION app_private.session_matches_challenge(uuid, uuid) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.award_achievement(text, text) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.join_group(text) TO gauss_runtime;
	END IF;
END
$$;

-- Existing policies were created for PUBLIC. Scope them to the runtime role.

DO $$
DECLARE
	p record;
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		FOR p IN
			SELECT schemaname, tablename, policyname
			FROM pg_policies
			WHERE schemaname = 'public'
				AND 'public'::name = ANY (roles)
		LOOP
			EXECUTE format(
				'ALTER POLICY %I ON %I.%I TO gauss_runtime',
				p.policyname,
				p.schemaname,
				p.tablename
			);
		END LOOP;
	END IF;
END
$$;

-- Tighten broad SELECT policies.

DROP POLICY daily_challenge_select ON public.daily_challenge;
CREATE POLICY daily_challenge_select ON public.daily_challenge
	FOR SELECT TO gauss_runtime
	USING (
		app_private.is_admin()
		OR (
			app_private.current_user_id() IS NOT NULL
			AND challenge_date <= current_date
		)
	);

DROP POLICY daily_challenge_result_select ON public.daily_challenge_result;
CREATE POLICY daily_challenge_result_select ON public.daily_challenge_result
	FOR SELECT TO gauss_runtime
	USING (
		user_id = app_private.current_user_id()
		OR app_private.is_admin()
	);

DROP POLICY track_select ON public.track;
CREATE POLICY track_select ON public.track
	FOR SELECT TO gauss_runtime
	USING (
		app_private.is_admin()
		OR (
			app_private.current_user_id() IS NOT NULL
			AND published
		)
	);

DROP POLICY track_step_select ON public.track_step;
CREATE POLICY track_step_select ON public.track_step
	FOR SELECT TO gauss_runtime
	USING (
		app_private.is_admin()
		OR (
			app_private.current_user_id() IS NOT NULL
			AND app_private.can_view_track_step(track_id)
		)
	);

-- Tighten write policies.

DROP POLICY game_session_insert ON public.game_session;
CREATE POLICY game_session_insert ON public.game_session
	FOR INSERT TO gauss_runtime
	WITH CHECK (
		user_id = app_private.current_user_id()
		AND (
			study_group_id IS NULL
			OR app_private.is_group_member(study_group_id)
		)
	);

DROP POLICY daily_challenge_result_insert ON public.daily_challenge_result;
CREATE POLICY daily_challenge_result_insert ON public.daily_challenge_result
	FOR INSERT TO gauss_runtime
	WITH CHECK (
		user_id = app_private.current_user_id()
		AND app_private.owns_session(game_session_id)
		AND app_private.session_matches_challenge(game_session_id, daily_challenge_id)
	);

DROP POLICY daily_challenge_result_update ON public.daily_challenge_result;
CREATE POLICY daily_challenge_result_update ON public.daily_challenge_result
	FOR UPDATE TO gauss_runtime
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

DROP POLICY exercise_attempt_update ON public.exercise_attempt;
CREATE POLICY exercise_attempt_update ON public.exercise_attempt
	FOR UPDATE TO gauss_runtime
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

DROP POLICY group_member_insert ON public.group_member;
CREATE POLICY group_member_insert ON public.group_member
	FOR INSERT TO gauss_runtime
	WITH CHECK (
		app_private.is_admin()
		OR app_private.is_group_admin(study_group_id)
	);

DROP POLICY user_achievement_insert ON public.user_achievement;
CREATE POLICY user_achievement_insert ON public.user_achievement
	FOR INSERT TO gauss_runtime
	WITH CHECK (app_private.is_admin());
