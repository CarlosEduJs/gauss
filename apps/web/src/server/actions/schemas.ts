import "server-only";

import { z } from "zod";

export const answerAtomSchema = z.union([z.number(), z.string(), z.boolean()]);

export const answerValueSchema = z.union([
	answerAtomSchema,
	z.array(answerAtomSchema),
]);

export const focusAreaSchema = z.enum([
	"aritmetica_mental",
	"relacoes_numericas",
	"raciocinio_matematico",
	"probabilidade_e_estatistica",
	"pensamento_quantitativo",
]);

export const placementAnswerSchema = z.object({
	exerciseId: z.string().min(1),
	answer: answerValueSchema,
	timeMs: z.number().int().min(0).max(600_000),
});

export const completePlacementSchema = z.object({
	sessionId: z.uuid(),
	answers: z.array(placementAnswerSchema).length(10),
});

export const startTrainingSchema = z.object({}).optional();

export const nextExerciseSchema = z.object({
	sessionId: z.uuid(),
	focusArea: focusAreaSchema.optional(),
});

export const submitAnswerSchema = z.object({
	sessionId: z.uuid(),
	exerciseId: z.string().min(1),
	answer: answerValueSchema,
	timeMs: z.number().int().min(0).max(600_000),
});

export const sessionIdSchema = z.object({
	sessionId: z.string().uuid(),
});

export const startTrackStepSchema = z.object({
	trackId: z.uuid(),
	stepId: z.uuid(),
});

export const dailyChallengeDateSchema = z
	.object({
		date: z
			.string()
			.regex(/^\d{4}-\d{2}-\d{2}$/)
			.optional(),
	})
	.optional();

export const duelIdSchema = z.object({
	duelId: z.uuid(),
});

export const createDuelSchema = z
	.object({
		questionCount: z.number().int().min(1).max(50).optional(),
	})
	.optional();

export const createGroupSchema = z.object({
	name: z.string().trim().min(3).max(80),
	visibility: z.enum(["private", "public"]).optional(),
});

export const joinGroupSchema = z.object({
	inviteCode: z.string().trim().min(1).max(32),
});

export const groupIdSchema = z.object({
	groupId: z.uuid(),
});

export const groupSearchSchema = z
	.object({
		query: z.string().trim().max(80).optional(),
		limit: z.number().int().min(1).max(50).optional(),
		offset: z.number().int().min(0).optional(),
	})
	.optional();

export const equipCosmeticsSchema = z.object({
	selectedAvatarCode: z.string().min(1).nullable().optional(),
	selectedFrameCode: z.string().min(1).nullable().optional(),
	selectedTitleCode: z.string().min(1).nullable().optional(),
	pinnedBadgeCodes: z.array(z.string().min(1)).max(3).optional(),
});

export const purchaseCosmeticSchema = z.object({
	itemCode: z.string().min(1),
});
