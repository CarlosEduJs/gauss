CREATE OR REPLACE FUNCTION app_private.upsert_generator_stat(
	p_generator_id text,
	p_level text,
	p_correct boolean,
	p_time_ms integer,
	p_difficulty_score integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
	v_level public.level := p_level::public.level;
	v_correct integer := CASE WHEN p_correct THEN 1 ELSE 0 END;
BEGIN
	IF p_time_ms < 0 OR p_difficulty_score < 1 OR p_difficulty_score > 5 THEN
		RAISE EXCEPTION 'invalid generator stat input' USING ERRCODE = '22023';
	END IF;

	INSERT INTO public.generator_stat (
		generator_id,
		level,
		attempts,
		correct_count,
		avg_time_ms,
		avg_difficulty,
		accuracy
	)
	VALUES (
		p_generator_id,
		v_level,
		1,
		v_correct,
		p_time_ms,
		p_difficulty_score,
		v_correct
	)
	ON CONFLICT (generator_id, level) DO UPDATE SET
		attempts = public.generator_stat.attempts + 1,
		correct_count = public.generator_stat.correct_count + v_correct,
		avg_time_ms = (
			public.generator_stat.avg_time_ms * public.generator_stat.attempts + p_time_ms
		) / (public.generator_stat.attempts + 1),
		avg_difficulty = (
			public.generator_stat.avg_difficulty * public.generator_stat.attempts + p_difficulty_score
		) / (public.generator_stat.attempts + 1),
		accuracy = (
			public.generator_stat.correct_count + v_correct
		)::real / (public.generator_stat.attempts + 1);
END;
$$;

CREATE OR REPLACE FUNCTION app_private.award_achievement_self(
	p_user_id text,
	p_achievement_code text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
	v_current_user_id text := app_private.current_user_id();
BEGIN
	IF v_current_user_id IS NULL THEN
		RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
	END IF;

	IF p_user_id <> v_current_user_id AND NOT app_private.is_admin() THEN
		RAISE EXCEPTION 'cannot award achievement for another user' USING ERRCODE = '42501';
	END IF;

	IF NOT EXISTS (
		SELECT 1 FROM public.achievement WHERE code = p_achievement_code
	) THEN
		RAISE EXCEPTION 'unknown achievement' USING ERRCODE = '22023';
	END IF;

	INSERT INTO public.user_achievement (user_id, achievement_code)
	VALUES (p_user_id, p_achievement_code)
	ON CONFLICT (user_id, achievement_code) DO NOTHING;

	RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION app_private.upsert_generator_stat(text, text, boolean, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.award_achievement_self(text, text) FROM PUBLIC;

DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		GRANT EXECUTE ON FUNCTION app_private.upsert_generator_stat(text, text, boolean, integer, integer) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.award_achievement_self(text, text) TO gauss_runtime;
	END IF;
END
$$;
