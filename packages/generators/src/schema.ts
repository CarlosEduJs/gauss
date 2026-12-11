import { z } from "zod";

import { GENERATOR_IDS, SKILL_IDS } from "./ids";
import { LEVELS } from "./levels";
import type { ExerciseInstance } from "./types";

const answerAtomSchema = z.union([z.number(), z.string(), z.boolean()]);

const answerValueSchema = z.union([
	answerAtomSchema,
	z.array(answerAtomSchema),
]);

const dimensionSchema = z.number().int().min(1).max(5);

export const exerciseSchema = z.object({
	exercise_id: z.string().min(1),
	generator_id: z.enum(GENERATOR_IDS),
	skill_id: z.enum(SKILL_IDS),
	challenge_type: z.enum([
		"conta_direta",
		"estimativa",
		"conta_reversa",
		"verdadeiro_ou_falso",
		"quebra_cabeca",
		"mercadinho",
		"sequencia",
	]),
	level: z.enum(LEVELS),
	parameters: z.record(z.string(), z.unknown()),
	difficulty: z.object({
		level: z.enum(LEVELS),
		dimensions: z.object({
			magnitude: dimensionSchema,
			estrutura: dimensionSchema,
			etapas: dimensionSchema,
			reagrupamento: dimensionSchema,
			familiaridade: dimensionSchema,
			flexibilidade: dimensionSchema,
			dependencias: dimensionSchema,
		}),
		score: dimensionSchema,
	}),
	statement: z.string().min(1),
	answer_type: z.enum([
		"integer",
		"decimal",
		"expression",
		"term_set",
		"fraction",
		"percentage",
		"ratio",
		"representation",
		"comparison_symbol",
		"boolean",
	]),
	expected_answer: answerValueSchema,
	accepted_answers: z.array(answerValueSchema),
	distractors: z.array(answerValueSchema).min(1),
	explanation: z.string().min(1),
	seed: z.number().int(),
	metadata: z
		.object({
			sequence_index: z.number().int().nonnegative(),
			derived_seed: z.number().int().nonnegative(),
			structure_key: z.string().min(1),
		})
		.catchall(z.unknown()),
});

export function validateExercise(instance: ExerciseInstance): ExerciseInstance {
	return exerciseSchema.parse(instance) as ExerciseInstance;
}
