import type { GeneratorId, SkillId } from "./ids";
import type { Level } from "./levels";

export type ChallengeType =
	| "conta_direta"
	| "estimativa"
	| "conta_reversa"
	| "verdadeiro_ou_falso"
	| "quebra_cabeca"
	| "mercadinho"
	| "sequencia";

export type AnswerType =
	| "integer"
	| "decimal"
	| "expression"
	| "term_set"
	| "fraction"
	| "percentage"
	| "ratio"
	| "representation"
	| "comparison_symbol"
	| "boolean";

export type AnswerAtom = number | string | boolean;

export type AnswerValue = AnswerAtom | AnswerAtom[];

export type DifficultyDimension = 1 | 2 | 3 | 4 | 5;

export interface DifficultyDimensions {
	magnitude: DifficultyDimension;
	estrutura: DifficultyDimension;
	etapas: DifficultyDimension;
	reagrupamento: DifficultyDimension;
	familiaridade: DifficultyDimension;
	flexibilidade: DifficultyDimension;
	dependencias: DifficultyDimension;
}

export interface Difficulty {
	level: Level;
	dimensions: DifficultyDimensions;
	score: number;
}

export interface ExerciseMetadata {
	sequence_index: number;
	derived_seed: number;
	structure_key: string;
	[key: string]: unknown;
}

export interface ExerciseInstance {
	exercise_id: string;
	generator_id: GeneratorId;
	skill_id: SkillId;
	challenge_type: ChallengeType;
	level: Level;
	parameters: Record<string, unknown>;
	difficulty: Difficulty;
	statement: string;
	answer_type: AnswerType;
	expected_answer: AnswerValue;
	accepted_answers: AnswerValue[];
	distractors: AnswerValue[];
	explanation: string;
	seed: number;
	metadata: ExerciseMetadata;
}

export interface GenerateOptions {
	seed: number;
	sequenceIndex?: number;
	recentKeys?: readonly string[];
}

export interface Generator {
	readonly id: GeneratorId;
	readonly skillId: SkillId;
	readonly name: string;
	generate(level: Level, options: GenerateOptions): ExerciseInstance;
}
