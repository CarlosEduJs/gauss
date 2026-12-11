import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	real,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import {
	answerTypeEnum,
	challengeTypeEnum,
	duelStatusEnum,
	gameModeEnum,
	gameStatusEnum,
	levelEnum,
} from "./enums";
import { studyGroup } from "./groups";

export const gameSession = pgTable(
	"game_session",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		mode: gameModeEnum("mode").notNull(),
		seed: integer("seed").notNull(),
		studyGroupId: uuid("study_group_id").references(() => studyGroup.id, {
			onDelete: "set null",
		}),
		dailyChallengeId: uuid("daily_challenge_id").references(
			() => dailyChallenge.id,
			{ onDelete: "set null" },
		),
		duelId: uuid("duel_id").references(() => duel.id, {
			onDelete: "set null",
		}),
		status: gameStatusEnum("status").default("active").notNull(),
		score: integer("score").default(0).notNull(),
		correctCount: integer("correct_count").default(0).notNull(),
		totalCount: integer("total_count").default(0).notNull(),
		pendingExercise: jsonb("pending_exercise").$type<Record<string, unknown>>(),
		startedAt: timestamp("started_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		finishedAt: timestamp("finished_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("game_session_userId_startedAt_idx").on(
			table.userId,
			table.startedAt,
		),
		index("game_session_userId_mode_status_idx").on(
			table.userId,
			table.mode,
			table.status,
		),
		index("game_session_groupId_startedAt_idx").on(
			table.studyGroupId,
			table.startedAt.desc(),
		),
		index("game_session_studyGroupId_idx").on(table.studyGroupId),
		index("game_session_dailyChallengeId_idx").on(table.dailyChallengeId),
		index("game_session_duelId_idx").on(table.duelId),
		check("game_session_score_check", sql`${table.score} >= 0`),
		check(
			"game_session_counts_check",
			sql`${table.correctCount} >= 0 AND ${table.correctCount} <= ${table.totalCount}`,
		),
	],
);

export const exerciseAttempt = pgTable(
	"exercise_attempt",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		gameSessionId: uuid("game_session_id")
			.notNull()
			.references(() => gameSession.id, { onDelete: "cascade" }),
		exerciseId: text("exercise_id").notNull(),
		generatorId: text("generator_id").notNull(),
		skillId: text("skill_id").notNull(),
		challengeType: challengeTypeEnum("challenge_type").notNull(),
		level: levelEnum("level").notNull(),
		difficultyScore: integer("difficulty_score").notNull(),
		difficulty: jsonb("difficulty").$type<Record<string, unknown>>().notNull(),
		parameters: jsonb("parameters").$type<Record<string, unknown>>().notNull(),
		answerType: answerTypeEnum("answer_type").notNull(),
		expectedAnswer: jsonb("expected_answer").$type<unknown>().notNull(),
		givenAnswer: jsonb("given_answer").$type<unknown>(),
		correct: boolean("correct").notNull(),
		performance: real("performance").notNull(),
		estimationAccuracy: real("estimation_accuracy"),
		timeMs: integer("time_ms").notNull(),
		points: integer("points").notNull(),
		structureKey: text("structure_key").notNull(),
		seed: integer("seed").notNull(),
		sequenceIndex: integer("sequence_index").notNull(),
		exerciseSnapshot: jsonb("exercise_snapshot")
			.$type<Record<string, unknown>>()
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("exercise_attempt_userId_createdAt_idx").on(
			table.userId,
			table.createdAt,
		),
		index("exercise_attempt_userId_skillId_createdAt_idx").on(
			table.userId,
			table.skillId,
			table.createdAt,
		),
		index("exercise_attempt_gameSessionId_idx").on(table.gameSessionId),
		uniqueIndex("exercise_attempt_gameSessionId_sequenceIndex_unique").on(
			table.gameSessionId,
			table.sequenceIndex,
		),
		index("exercise_attempt_userId_generatorId_createdAt_idx").on(
			table.userId,
			table.generatorId,
			table.createdAt.desc(),
		),
		index("exercise_attempt_skillId_createdAt_idx").on(
			table.skillId,
			table.createdAt.desc(),
		),
		index("exercise_attempt_generatorId_level_createdAt_idx").on(
			table.generatorId,
			table.level,
			table.createdAt.desc(),
		),
		check(
			"exercise_attempt_difficulty_check",
			sql`${table.difficultyScore} >= 1 AND ${table.difficultyScore} <= 5`,
		),
		check(
			"exercise_attempt_performance_check",
			sql`${table.performance} >= 0 AND ${table.performance} <= 1`,
		),
		check(
			"exercise_attempt_accuracy_check",
			sql`${table.estimationAccuracy} IS NULL OR (${table.estimationAccuracy} >= 0 AND ${table.estimationAccuracy} <= 1)`,
		),
		check("exercise_attempt_time_check", sql`${table.timeMs} >= 0`),
		check("exercise_attempt_points_check", sql`${table.points} >= 0`),
		check("exercise_attempt_sequence_check", sql`${table.sequenceIndex} >= 0`),
	],
);

export const dailyChallenge = pgTable(
	"daily_challenge",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		challengeDate: date("challenge_date").notNull().unique(),
		seed: integer("seed").notNull(),
		sequenceLength: integer("sequence_length").default(10).notNull(),
		config: jsonb("config")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		check(
			"daily_challenge_sequence_length_check",
			sql`${table.sequenceLength} > 0`,
		),
	],
);

export const dailyChallengeResult = pgTable(
	"daily_challenge_result",
	{
		dailyChallengeId: uuid("daily_challenge_id")
			.notNull()
			.references(() => dailyChallenge.id, { onDelete: "cascade" }),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		gameSessionId: uuid("game_session_id")
			.notNull()
			.unique()
			.references(() => gameSession.id, { onDelete: "cascade" }),
		score: integer("score").default(0).notNull(),
		correctCount: integer("correct_count").default(0).notNull(),
		totalCount: integer("total_count").default(0).notNull(),
		totalTimeMs: integer("total_time_ms").default(0).notNull(),
		completedAt: timestamp("completed_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.dailyChallengeId, table.userId] }),
		index("daily_challenge_result_challenge_rank_idx").on(
			table.dailyChallengeId,
			table.score.desc(),
			table.totalTimeMs.asc(),
		),
		index("daily_challenge_result_userId_idx").on(table.userId),
		check("daily_challenge_result_score_check", sql`${table.score} >= 0`),
		check(
			"daily_challenge_result_counts_check",
			sql`${table.correctCount} >= 0 AND ${table.correctCount} <= ${table.totalCount}`,
		),
		check("daily_challenge_result_time_check", sql`${table.totalTimeMs} >= 0`),
	],
);

export const duel = pgTable(
	"duel",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		seed: integer("seed").notNull(),
		hostId: text("host_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		questionCount: integer("question_count").default(10).notNull(),
		status: duelStatusEnum("status").default("pending").notNull(),
		startedAt: timestamp("started_at", { withTimezone: true }),
		finishedAt: timestamp("finished_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("duel_hostId_idx").on(table.hostId),
		index("duel_status_createdAt_idx").on(table.status, table.createdAt.desc()),
		check("duel_question_count_check", sql`${table.questionCount} > 0`),
	],
);

export const duelParticipant = pgTable(
	"duel_participant",
	{
		duelId: uuid("duel_id")
			.notNull()
			.references(() => duel.id, { onDelete: "cascade" }),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		gameSessionId: uuid("game_session_id")
			.notNull()
			.unique()
			.references(() => gameSession.id, { onDelete: "cascade" }),
		score: integer("score").default(0).notNull(),
		correctCount: integer("correct_count").default(0).notNull(),
		totalTimeMs: integer("total_time_ms").default(0).notNull(),
		rank: integer("rank"),
		joinedAt: timestamp("joined_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.duelId, table.userId] }),
		index("duel_participant_userId_idx").on(table.userId),
		index("duel_participant_duel_rank_idx").on(
			table.duelId,
			table.score.desc(),
			table.totalTimeMs.asc(),
		),
		check("duel_participant_score_check", sql`${table.score} >= 0`),
		check("duel_participant_time_check", sql`${table.totalTimeMs} >= 0`),
		check(
			"duel_participant_rank_check",
			sql`${table.rank} IS NULL OR ${table.rank} > 0`,
		),
	],
);
