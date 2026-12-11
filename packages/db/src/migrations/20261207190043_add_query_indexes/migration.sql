DROP INDEX "daily_challenge_result_challenge_score_idx";--> statement-breakpoint
DROP INDEX "exercise_attempt_generatorId_level_idx";--> statement-breakpoint
DROP INDEX "skill_state_userId_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "account_providerId_accountId_unique" ON "account" ("provider_id","account_id");--> statement-breakpoint
CREATE INDEX "session_expiresAt_idx" ON "session" ("expires_at");--> statement-breakpoint
CREATE INDEX "daily_challenge_result_challenge_rank_idx" ON "daily_challenge_result" ("daily_challenge_id","score" DESC NULLS LAST,"total_time_ms");--> statement-breakpoint
CREATE INDEX "duel_status_createdAt_idx" ON "duel" ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "duel_participant_duel_rank_idx" ON "duel_participant" ("duel_id","score" DESC NULLS LAST,"total_time_ms");--> statement-breakpoint
CREATE UNIQUE INDEX "exercise_attempt_gameSessionId_sequenceIndex_unique" ON "exercise_attempt" ("game_session_id","sequence_index");--> statement-breakpoint
CREATE INDEX "exercise_attempt_userId_generatorId_createdAt_idx" ON "exercise_attempt" ("user_id","generator_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "exercise_attempt_skillId_createdAt_idx" ON "exercise_attempt" ("skill_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "exercise_attempt_generatorId_level_createdAt_idx" ON "exercise_attempt" ("generator_id","level","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "game_session_userId_mode_status_idx" ON "game_session" ("user_id","mode","status");--> statement-breakpoint
CREATE INDEX "game_session_groupId_startedAt_idx" ON "game_session" ("study_group_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "group_member_studyGroupId_role_idx" ON "group_member" ("study_group_id","role");--> statement-breakpoint
CREATE INDEX "study_group_visibility_idx" ON "study_group" ("visibility") WHERE "visibility" = 'public';--> statement-breakpoint
CREATE INDEX "player_profile_league_points_idx" ON "player_profile" ("league","total_points" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "player_profile_totalPoints_idx" ON "player_profile" ("total_points" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "skill_state_userId_weakSpot_partial_idx" ON "skill_state" ("user_id") WHERE "weak_spot";--> statement-breakpoint
CREATE INDEX "skill_state_userId_roundsUntilReview_idx" ON "skill_state" ("user_id","rounds_until_review");--> statement-breakpoint
CREATE INDEX "skill_state_skillId_idx" ON "skill_state" ("skill_id");