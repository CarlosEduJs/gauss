-- RLS for Gauss domain tables.
-- Auth tables (user, session, account, verification) intentionally have no RLS
-- because Better Auth must operate before a per-user context exists.

CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.current_user_id()
RETURNS text
LANGUAGE sql
STABLE
AS $$
	SELECT nullif(current_setting('app.user_id', true), '')
$$;

CREATE OR REPLACE FUNCTION app_private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
	SELECT coalesce(current_setting('app.role', true) = 'admin', false)
$$;

CREATE OR REPLACE FUNCTION app_private.is_group_member(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT EXISTS (
		SELECT 1
		FROM public.group_member gm
		WHERE gm.study_group_id = p_group_id
			AND gm.user_id = app_private.current_user_id()
	)
$$;

CREATE OR REPLACE FUNCTION app_private.is_group_admin(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT
		app_private.is_admin()
		OR EXISTS (
			SELECT 1
			FROM public.group_member gm
			WHERE gm.study_group_id = p_group_id
				AND gm.user_id = app_private.current_user_id()
				AND gm.role IN ('owner', 'admin')
		)
		OR EXISTS (
			SELECT 1
			FROM public.study_group sg
			WHERE sg.id = p_group_id
				AND sg.owner_id = app_private.current_user_id()
		)
$$;

CREATE OR REPLACE FUNCTION app_private.owns_session(p_session_id uuid)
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
			AND gs.user_id = app_private.current_user_id()
	)
$$;

CREATE OR REPLACE FUNCTION app_private.can_view_session(p_session_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT
		app_private.is_admin()
		OR EXISTS (
			SELECT 1
			FROM public.game_session gs
			WHERE gs.id = p_session_id
				AND (
					gs.user_id = app_private.current_user_id()
					OR (
						gs.study_group_id IS NOT NULL
						AND app_private.is_group_admin(gs.study_group_id)
					)
				)
		)
$$;

CREATE OR REPLACE FUNCTION app_private.is_duel_participant(p_duel_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT EXISTS (
		SELECT 1
		FROM public.duel_participant dp
		WHERE dp.duel_id = p_duel_id
			AND dp.user_id = app_private.current_user_id()
	)
$$;

CREATE OR REPLACE FUNCTION app_private.is_duel_host(p_duel_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT
		app_private.is_admin()
		OR EXISTS (
			SELECT 1
			FROM public.duel d
			WHERE d.id = p_duel_id
				AND d.host_id = app_private.current_user_id()
		)
$$;

CREATE OR REPLACE FUNCTION app_private.can_view_track_step(p_track_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
	SELECT
		app_private.is_admin()
		OR EXISTS (
			SELECT 1
			FROM public.track t
			WHERE t.id = p_track_id
				AND t.published
		)
$$;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_private FROM PUBLIC;

DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		GRANT USAGE ON SCHEMA app_private TO gauss_runtime;
		GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO gauss_runtime;
		GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO gauss_runtime;
		GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gauss_runtime;
	END IF;
END
$$;

ALTER TABLE public.player_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_attempt ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_challenge ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_challenge_result ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_step ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_track_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duel ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duel_participant ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievement ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievement ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generator_stat ENABLE ROW LEVEL SECURITY;

-- player_profile
CREATE POLICY player_profile_select ON public.player_profile
	FOR SELECT
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY player_profile_insert ON public.player_profile
	FOR INSERT
	WITH CHECK (user_id = app_private.current_user_id());

CREATE POLICY player_profile_update ON public.player_profile
	FOR UPDATE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin())
	WITH CHECK (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY player_profile_delete ON public.player_profile
	FOR DELETE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

-- skill_state
CREATE POLICY skill_state_select ON public.skill_state
	FOR SELECT
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY skill_state_insert ON public.skill_state
	FOR INSERT
	WITH CHECK (user_id = app_private.current_user_id());

CREATE POLICY skill_state_update ON public.skill_state
	FOR UPDATE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin())
	WITH CHECK (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY skill_state_delete ON public.skill_state
	FOR DELETE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

-- game_session
CREATE POLICY game_session_select ON public.game_session
	FOR SELECT
	USING (
		user_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR (
			study_group_id IS NOT NULL
			AND app_private.is_group_admin(study_group_id)
		)
	);

CREATE POLICY game_session_insert ON public.game_session
	FOR INSERT
	WITH CHECK (user_id = app_private.current_user_id());

CREATE POLICY game_session_update ON public.game_session
	FOR UPDATE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin())
	WITH CHECK (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY game_session_delete ON public.game_session
	FOR DELETE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

-- exercise_attempt
CREATE POLICY exercise_attempt_select ON public.exercise_attempt
	FOR SELECT
	USING (
		user_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.can_view_session(game_session_id)
	);

CREATE POLICY exercise_attempt_insert ON public.exercise_attempt
	FOR INSERT
	WITH CHECK (
		user_id = app_private.current_user_id()
		AND app_private.owns_session(game_session_id)
	);

CREATE POLICY exercise_attempt_update ON public.exercise_attempt
	FOR UPDATE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin())
	WITH CHECK (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY exercise_attempt_delete ON public.exercise_attempt
	FOR DELETE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

-- daily_challenge
CREATE POLICY daily_challenge_select ON public.daily_challenge
	FOR SELECT
	USING (
		app_private.current_user_id() IS NOT NULL
		OR app_private.is_admin()
	);

CREATE POLICY daily_challenge_insert ON public.daily_challenge
	FOR INSERT
	WITH CHECK (app_private.is_admin());

CREATE POLICY daily_challenge_update ON public.daily_challenge
	FOR UPDATE
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

CREATE POLICY daily_challenge_delete ON public.daily_challenge
	FOR DELETE
	USING (app_private.is_admin());

-- daily_challenge_result
CREATE POLICY daily_challenge_result_select ON public.daily_challenge_result
	FOR SELECT
	USING (
		app_private.current_user_id() IS NOT NULL
		OR app_private.is_admin()
	);

CREATE POLICY daily_challenge_result_insert ON public.daily_challenge_result
	FOR INSERT
	WITH CHECK (user_id = app_private.current_user_id());

CREATE POLICY daily_challenge_result_update ON public.daily_challenge_result
	FOR UPDATE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin())
	WITH CHECK (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY daily_challenge_result_delete ON public.daily_challenge_result
	FOR DELETE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

-- study_group
CREATE POLICY study_group_select ON public.study_group
	FOR SELECT
	USING (
		owner_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_group_member(id)
	);

CREATE POLICY study_group_insert ON public.study_group
	FOR INSERT
	WITH CHECK (owner_id = app_private.current_user_id());

CREATE POLICY study_group_update ON public.study_group
	FOR UPDATE
	USING (
		owner_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_group_admin(id)
	)
	WITH CHECK (
		owner_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_group_admin(id)
	);

CREATE POLICY study_group_delete ON public.study_group
	FOR DELETE
	USING (owner_id = app_private.current_user_id() OR app_private.is_admin());

-- group_member
CREATE POLICY group_member_select ON public.group_member
	FOR SELECT
	USING (
		user_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_group_member(study_group_id)
	);

CREATE POLICY group_member_insert ON public.group_member
	FOR INSERT
	WITH CHECK (
		user_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_group_admin(study_group_id)
	);

CREATE POLICY group_member_update ON public.group_member
	FOR UPDATE
	USING (app_private.is_admin() OR app_private.is_group_admin(study_group_id))
	WITH CHECK (app_private.is_admin() OR app_private.is_group_admin(study_group_id));

CREATE POLICY group_member_delete ON public.group_member
	FOR DELETE
	USING (app_private.is_admin() OR app_private.is_group_admin(study_group_id));

-- track
CREATE POLICY track_select ON public.track
	FOR SELECT
	USING (published OR app_private.is_admin());

CREATE POLICY track_insert ON public.track
	FOR INSERT
	WITH CHECK (app_private.is_admin());

CREATE POLICY track_update ON public.track
	FOR UPDATE
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

CREATE POLICY track_delete ON public.track
	FOR DELETE
	USING (app_private.is_admin());

-- track_step
CREATE POLICY track_step_select ON public.track_step
	FOR SELECT
	USING (app_private.can_view_track_step(track_id));

CREATE POLICY track_step_insert ON public.track_step
	FOR INSERT
	WITH CHECK (app_private.is_admin());

CREATE POLICY track_step_update ON public.track_step
	FOR UPDATE
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

CREATE POLICY track_step_delete ON public.track_step
	FOR DELETE
	USING (app_private.is_admin());

-- user_track_progress
CREATE POLICY user_track_progress_select ON public.user_track_progress
	FOR SELECT
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY user_track_progress_insert ON public.user_track_progress
	FOR INSERT
	WITH CHECK (user_id = app_private.current_user_id());

CREATE POLICY user_track_progress_update ON public.user_track_progress
	FOR UPDATE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin())
	WITH CHECK (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY user_track_progress_delete ON public.user_track_progress
	FOR DELETE
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

-- duel
CREATE POLICY duel_select ON public.duel
	FOR SELECT
	USING (
		host_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_duel_participant(id)
	);

CREATE POLICY duel_insert ON public.duel
	FOR INSERT
	WITH CHECK (host_id = app_private.current_user_id());

CREATE POLICY duel_update ON public.duel
	FOR UPDATE
	USING (host_id = app_private.current_user_id() OR app_private.is_admin())
	WITH CHECK (host_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY duel_delete ON public.duel
	FOR DELETE
	USING (host_id = app_private.current_user_id() OR app_private.is_admin());

-- duel_participant
CREATE POLICY duel_participant_select ON public.duel_participant
	FOR SELECT
	USING (
		user_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_duel_participant(duel_id)
	);

CREATE POLICY duel_participant_insert ON public.duel_participant
	FOR INSERT
	WITH CHECK (
		user_id = app_private.current_user_id()
		OR app_private.is_admin()
		OR app_private.is_duel_host(duel_id)
	);

CREATE POLICY duel_participant_update ON public.duel_participant
	FOR UPDATE
	USING (app_private.is_admin() OR app_private.is_duel_host(duel_id))
	WITH CHECK (app_private.is_admin() OR app_private.is_duel_host(duel_id));

CREATE POLICY duel_participant_delete ON public.duel_participant
	FOR DELETE
	USING (app_private.is_admin() OR app_private.is_duel_host(duel_id));

-- achievement
CREATE POLICY achievement_select ON public.achievement
	FOR SELECT
	USING (
		app_private.current_user_id() IS NOT NULL
		OR app_private.is_admin()
	);

CREATE POLICY achievement_insert ON public.achievement
	FOR INSERT
	WITH CHECK (app_private.is_admin());

CREATE POLICY achievement_update ON public.achievement
	FOR UPDATE
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

CREATE POLICY achievement_delete ON public.achievement
	FOR DELETE
	USING (app_private.is_admin());

-- user_achievement
CREATE POLICY user_achievement_select ON public.user_achievement
	FOR SELECT
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY user_achievement_insert ON public.user_achievement
	FOR INSERT
	WITH CHECK (user_id = app_private.current_user_id() OR app_private.is_admin());

CREATE POLICY user_achievement_update ON public.user_achievement
	FOR UPDATE
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

CREATE POLICY user_achievement_delete ON public.user_achievement
	FOR DELETE
	USING (app_private.is_admin());

-- generator_stat
CREATE POLICY generator_stat_select ON public.generator_stat
	FOR SELECT
	USING (
		app_private.current_user_id() IS NOT NULL
		OR app_private.is_admin()
	);

CREATE POLICY generator_stat_insert ON public.generator_stat
	FOR INSERT
	WITH CHECK (app_private.is_admin());

CREATE POLICY generator_stat_update ON public.generator_stat
	FOR UPDATE
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());

CREATE POLICY generator_stat_delete ON public.generator_stat
	FOR DELETE
	USING (app_private.is_admin());
