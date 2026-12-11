CREATE TYPE "answer_type" AS ENUM('integer', 'decimal', 'expression', 'term_set', 'fraction', 'percentage', 'ratio', 'representation', 'comparison_symbol', 'boolean');--> statement-breakpoint
CREATE TYPE "challenge_type" AS ENUM('conta_direta', 'estimativa', 'conta_reversa', 'verdadeiro_ou_falso', 'quebra_cabeca', 'mercadinho', 'sequencia');--> statement-breakpoint
CREATE TYPE "duel_status" AS ENUM('pending', 'active', 'finished', 'cancelled');--> statement-breakpoint
CREATE TYPE "game_mode" AS ENUM('placement', 'trilha', 'treino', 'desafio_do_dia', 'duelo', 'sala');--> statement-breakpoint
CREATE TYPE "game_status" AS ENUM('active', 'finished', 'abandoned');--> statement-breakpoint
CREATE TYPE "group_role" AS ENUM('owner', 'admin', 'member');--> statement-breakpoint
CREATE TYPE "group_visibility" AS ENUM('private', 'public');--> statement-breakpoint
CREATE TYPE "league" AS ENUM('bronze', 'prata', 'ouro');--> statement-breakpoint
CREATE TYPE "level" AS ENUM('inicial', 'basico', 'intermediario', 'avancado', 'superior');--> statement-breakpoint
CREATE TYPE "track_step_kind" AS ENUM('explicacao', 'pratica', 'desafio');--> statement-breakpoint
CREATE TYPE "user_role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TABLE "achievement" (
	"code" text PRIMARY KEY,
	"name" text NOT NULL,
	"description" text,
	"criteria" jsonb DEFAULT '{}' NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "achievement_points_check" CHECK ("points" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user_achievement" (
	"user_id" text,
	"achievement_code" text,
	"earned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	CONSTRAINT "user_achievement_pkey" PRIMARY KEY("user_id","achievement_code")
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'user'::"user_role" NOT NULL,
	"handle" text UNIQUE,
	"last_login_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generator_stat" (
	"generator_id" text,
	"level" "level",
	"attempts" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"avg_time_ms" real DEFAULT 0 NOT NULL,
	"avg_difficulty" real DEFAULT 0 NOT NULL,
	"accuracy" real DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "generator_stat_pkey" PRIMARY KEY("generator_id","level"),
	CONSTRAINT "generator_stat_attempts_check" CHECK ("attempts" >= 0),
	CONSTRAINT "generator_stat_correct_check" CHECK ("correct_count" >= 0 AND "correct_count" <= "attempts"),
	CONSTRAINT "generator_stat_time_check" CHECK ("avg_time_ms" >= 0),
	CONSTRAINT "generator_stat_difficulty_check" CHECK ("avg_difficulty" >= 0 AND "avg_difficulty" <= 5),
	CONSTRAINT "generator_stat_accuracy_check" CHECK ("accuracy" >= 0 AND "accuracy" <= 1)
);
--> statement-breakpoint
CREATE TABLE "daily_challenge" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"challenge_date" date NOT NULL UNIQUE,
	"seed" integer NOT NULL,
	"sequence_length" integer DEFAULT 10 NOT NULL,
	"config" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_challenge_sequence_length_check" CHECK ("sequence_length" > 0)
);
--> statement-breakpoint
CREATE TABLE "daily_challenge_result" (
	"daily_challenge_id" uuid,
	"user_id" text,
	"game_session_id" uuid NOT NULL UNIQUE,
	"score" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"total_count" integer DEFAULT 0 NOT NULL,
	"total_time_ms" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_challenge_result_pkey" PRIMARY KEY("daily_challenge_id","user_id"),
	CONSTRAINT "daily_challenge_result_score_check" CHECK ("score" >= 0),
	CONSTRAINT "daily_challenge_result_counts_check" CHECK ("correct_count" >= 0 AND "correct_count" <= "total_count"),
	CONSTRAINT "daily_challenge_result_time_check" CHECK ("total_time_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "duel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"seed" integer NOT NULL,
	"host_id" text NOT NULL,
	"question_count" integer DEFAULT 10 NOT NULL,
	"status" "duel_status" DEFAULT 'pending'::"duel_status" NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "duel_question_count_check" CHECK ("question_count" > 0)
);
--> statement-breakpoint
CREATE TABLE "duel_participant" (
	"duel_id" uuid,
	"user_id" text,
	"game_session_id" uuid NOT NULL UNIQUE,
	"score" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"total_time_ms" integer DEFAULT 0 NOT NULL,
	"rank" integer,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "duel_participant_pkey" PRIMARY KEY("duel_id","user_id"),
	CONSTRAINT "duel_participant_score_check" CHECK ("score" >= 0),
	CONSTRAINT "duel_participant_time_check" CHECK ("total_time_ms" >= 0),
	CONSTRAINT "duel_participant_rank_check" CHECK ("rank" IS NULL OR "rank" > 0)
);
--> statement-breakpoint
CREATE TABLE "exercise_attempt" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"game_session_id" uuid NOT NULL,
	"exercise_id" text NOT NULL,
	"generator_id" text NOT NULL,
	"skill_id" text NOT NULL,
	"challenge_type" "challenge_type" NOT NULL,
	"level" "level" NOT NULL,
	"difficulty_score" integer NOT NULL,
	"difficulty" jsonb NOT NULL,
	"parameters" jsonb NOT NULL,
	"answer_type" "answer_type" NOT NULL,
	"expected_answer" jsonb NOT NULL,
	"given_answer" jsonb,
	"correct" boolean NOT NULL,
	"performance" real NOT NULL,
	"estimation_accuracy" real,
	"time_ms" integer NOT NULL,
	"points" integer NOT NULL,
	"structure_key" text NOT NULL,
	"seed" integer NOT NULL,
	"sequence_index" integer NOT NULL,
	"exercise_snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_attempt_difficulty_check" CHECK ("difficulty_score" >= 1 AND "difficulty_score" <= 5),
	CONSTRAINT "exercise_attempt_performance_check" CHECK ("performance" >= 0 AND "performance" <= 1),
	CONSTRAINT "exercise_attempt_accuracy_check" CHECK ("estimation_accuracy" IS NULL OR ("estimation_accuracy" >= 0 AND "estimation_accuracy" <= 1)),
	CONSTRAINT "exercise_attempt_time_check" CHECK ("time_ms" >= 0),
	CONSTRAINT "exercise_attempt_points_check" CHECK ("points" >= 0),
	CONSTRAINT "exercise_attempt_sequence_check" CHECK ("sequence_index" >= 0)
);
--> statement-breakpoint
CREATE TABLE "game_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"mode" "game_mode" NOT NULL,
	"seed" integer NOT NULL,
	"study_group_id" uuid,
	"daily_challenge_id" uuid,
	"duel_id" uuid,
	"status" "game_status" DEFAULT 'active'::"game_status" NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"total_count" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_session_score_check" CHECK ("score" >= 0),
	CONSTRAINT "game_session_counts_check" CHECK ("correct_count" >= 0 AND "correct_count" <= "total_count")
);
--> statement-breakpoint
CREATE TABLE "group_member" (
	"study_group_id" uuid,
	"user_id" text,
	"role" "group_role" DEFAULT 'member'::"group_role" NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "group_member_pkey" PRIMARY KEY("study_group_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "study_group" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"owner_id" text NOT NULL,
	"invite_code" text NOT NULL UNIQUE,
	"visibility" "group_visibility" DEFAULT 'private'::"group_visibility" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_profile" (
	"user_id" text PRIMARY KEY,
	"total_points" integer DEFAULT 0 NOT NULL,
	"current_streak_days" integer DEFAULT 0 NOT NULL,
	"longest_streak_days" integer DEFAULT 0 NOT NULL,
	"last_played_on" date,
	"league" "league" DEFAULT 'bronze'::"league" NOT NULL,
	"placement_completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_profile_points_check" CHECK ("total_points" >= 0),
	CONSTRAINT "player_profile_current_streak_check" CHECK ("current_streak_days" >= 0),
	CONSTRAINT "player_profile_longest_streak_check" CHECK ("longest_streak_days" >= 0)
);
--> statement-breakpoint
CREATE TABLE "skill_state" (
	"user_id" text,
	"skill_id" text,
	"rating" real DEFAULT 1.5 NOT NULL,
	"mastery" real DEFAULT 0.125 NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"streak" integer DEFAULT 0 NOT NULL,
	"avg_time_ms" integer DEFAULT 0 NOT NULL,
	"review_interval" integer DEFAULT 1 NOT NULL,
	"rounds_until_review" integer DEFAULT 0 NOT NULL,
	"weak_spot" boolean DEFAULT false NOT NULL,
	"last_practiced_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skill_state_pkey" PRIMARY KEY("user_id","skill_id"),
	CONSTRAINT "skill_state_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5),
	CONSTRAINT "skill_state_mastery_check" CHECK ("mastery" >= 0 AND "mastery" <= 1),
	CONSTRAINT "skill_state_attempts_check" CHECK ("attempts" >= 0),
	CONSTRAINT "skill_state_correct_check" CHECK ("correct_count" >= 0 AND "correct_count" <= "attempts"),
	CONSTRAINT "skill_state_streak_check" CHECK ("streak" >= 0),
	CONSTRAINT "skill_state_avg_time_check" CHECK ("avg_time_ms" >= 0),
	CONSTRAINT "skill_state_review_interval_check" CHECK ("review_interval" >= 1),
	CONSTRAINT "skill_state_rounds_until_review_check" CHECK ("rounds_until_review" >= 0)
);
--> statement-breakpoint
CREATE TABLE "track" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"skill_id" text,
	"slug" text NOT NULL UNIQUE,
	"title" text NOT NULL,
	"description" text,
	"order_index" integer DEFAULT 0 NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "track_order_index_check" CHECK ("order_index" >= 0)
);
--> statement-breakpoint
CREATE TABLE "track_step" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"track_id" uuid NOT NULL,
	"step_index" integer NOT NULL,
	"kind" "track_step_kind" NOT NULL,
	"skill_id" text,
	"target_level" "level" NOT NULL,
	"config" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "track_step_step_index_check" CHECK ("step_index" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user_track_progress" (
	"user_id" text,
	"track_id" uuid,
	"current_step_index" integer DEFAULT 0 NOT NULL,
	"unlocked_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_track_progress_pkey" PRIMARY KEY("user_id","track_id"),
	CONSTRAINT "user_track_progress_step_check" CHECK ("current_step_index" >= 0)
);
--> statement-breakpoint
CREATE INDEX "user_achievement_achievementCode_idx" ON "user_achievement" ("achievement_code");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");--> statement-breakpoint
CREATE INDEX "daily_challenge_result_challenge_score_idx" ON "daily_challenge_result" ("daily_challenge_id","score");--> statement-breakpoint
CREATE INDEX "daily_challenge_result_userId_idx" ON "daily_challenge_result" ("user_id");--> statement-breakpoint
CREATE INDEX "duel_hostId_idx" ON "duel" ("host_id");--> statement-breakpoint
CREATE INDEX "duel_participant_userId_idx" ON "duel_participant" ("user_id");--> statement-breakpoint
CREATE INDEX "exercise_attempt_userId_createdAt_idx" ON "exercise_attempt" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "exercise_attempt_userId_skillId_createdAt_idx" ON "exercise_attempt" ("user_id","skill_id","created_at");--> statement-breakpoint
CREATE INDEX "exercise_attempt_gameSessionId_idx" ON "exercise_attempt" ("game_session_id");--> statement-breakpoint
CREATE INDEX "exercise_attempt_generatorId_level_idx" ON "exercise_attempt" ("generator_id","level");--> statement-breakpoint
CREATE INDEX "game_session_userId_startedAt_idx" ON "game_session" ("user_id","started_at");--> statement-breakpoint
CREATE INDEX "game_session_studyGroupId_idx" ON "game_session" ("study_group_id");--> statement-breakpoint
CREATE INDEX "game_session_dailyChallengeId_idx" ON "game_session" ("daily_challenge_id");--> statement-breakpoint
CREATE INDEX "game_session_duelId_idx" ON "game_session" ("duel_id");--> statement-breakpoint
CREATE INDEX "group_member_userId_idx" ON "group_member" ("user_id");--> statement-breakpoint
CREATE INDEX "study_group_ownerId_idx" ON "study_group" ("owner_id");--> statement-breakpoint
CREATE INDEX "skill_state_userId_idx" ON "skill_state" ("user_id");--> statement-breakpoint
CREATE INDEX "track_skillId_idx" ON "track" ("skill_id");--> statement-breakpoint
CREATE INDEX "track_published_order_idx" ON "track" ("published","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "track_step_track_step_unique" ON "track_step" ("track_id","step_index");--> statement-breakpoint
CREATE INDEX "track_step_skillId_idx" ON "track_step" ("skill_id");--> statement-breakpoint
CREATE INDEX "user_track_progress_trackId_idx" ON "user_track_progress" ("track_id");--> statement-breakpoint
ALTER TABLE "user_achievement" ADD CONSTRAINT "user_achievement_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_achievement" ADD CONSTRAINT "user_achievement_achievement_code_achievement_code_fkey" FOREIGN KEY ("achievement_code") REFERENCES "achievement"("code") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "daily_challenge_result" ADD CONSTRAINT "daily_challenge_result_EhjqWXAiYf5T_fkey" FOREIGN KEY ("daily_challenge_id") REFERENCES "daily_challenge"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "daily_challenge_result" ADD CONSTRAINT "daily_challenge_result_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "daily_challenge_result" ADD CONSTRAINT "daily_challenge_result_game_session_id_game_session_id_fkey" FOREIGN KEY ("game_session_id") REFERENCES "game_session"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "duel" ADD CONSTRAINT "duel_host_id_user_id_fkey" FOREIGN KEY ("host_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "duel_participant" ADD CONSTRAINT "duel_participant_duel_id_duel_id_fkey" FOREIGN KEY ("duel_id") REFERENCES "duel"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "duel_participant" ADD CONSTRAINT "duel_participant_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "duel_participant" ADD CONSTRAINT "duel_participant_game_session_id_game_session_id_fkey" FOREIGN KEY ("game_session_id") REFERENCES "game_session"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_attempt" ADD CONSTRAINT "exercise_attempt_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_attempt" ADD CONSTRAINT "exercise_attempt_game_session_id_game_session_id_fkey" FOREIGN KEY ("game_session_id") REFERENCES "game_session"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "game_session" ADD CONSTRAINT "game_session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "game_session" ADD CONSTRAINT "game_session_study_group_id_study_group_id_fkey" FOREIGN KEY ("study_group_id") REFERENCES "study_group"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "game_session" ADD CONSTRAINT "game_session_daily_challenge_id_daily_challenge_id_fkey" FOREIGN KEY ("daily_challenge_id") REFERENCES "daily_challenge"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "game_session" ADD CONSTRAINT "game_session_duel_id_duel_id_fkey" FOREIGN KEY ("duel_id") REFERENCES "duel"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "group_member" ADD CONSTRAINT "group_member_study_group_id_study_group_id_fkey" FOREIGN KEY ("study_group_id") REFERENCES "study_group"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "group_member" ADD CONSTRAINT "group_member_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "study_group" ADD CONSTRAINT "study_group_owner_id_user_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "player_profile" ADD CONSTRAINT "player_profile_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "skill_state" ADD CONSTRAINT "skill_state_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "track_step" ADD CONSTRAINT "track_step_track_id_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "track"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_track_progress" ADD CONSTRAINT "user_track_progress_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_track_progress" ADD CONSTRAINT "user_track_progress_track_id_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "track"("id") ON DELETE CASCADE;