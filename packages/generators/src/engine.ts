import { createDifficulty } from "./difficulty";
import { GenerationError } from "./errors";
import type { GeneratorId, SkillId } from "./ids";
import type { Level } from "./levels";
import { deriveSeed, Rng } from "./rng";
import { validateExercise } from "./schema";
import type {
	AnswerType,
	AnswerValue,
	ChallengeType,
	DifficultyDimensions,
	ExerciseInstance,
	GenerateOptions,
} from "./types";

export const MAX_ATTEMPTS = 100;

export interface GenerationContext {
	level: Level;
	seed: number;
	sequenceIndex: number;
	derivedSeed: number;
	rng: Rng;
	recentKeys: ReadonlySet<string>;
}

export interface BuildExerciseInput {
	generatorId: GeneratorId;
	skillId: SkillId;
	challengeType?: ChallengeType;
	level: Level;
	parameters: Record<string, unknown>;
	dimensions: DifficultyDimensions;
	statement: string;
	answerType: AnswerType;
	expectedAnswer: AnswerValue;
	acceptedAnswers?: AnswerValue[];
	distractors: AnswerValue[];
	explanation: string;
	seed: number;
	sequenceIndex: number;
	structureKey: string;
}

export function makeExercise(input: BuildExerciseInput): ExerciseInstance {
	const derivedSeed = deriveSeed(
		input.seed,
		input.generatorId,
		input.sequenceIndex,
	);

	return {
		exercise_id: `ex_${derivedSeed.toString(16).padStart(8, "0")}`,
		generator_id: input.generatorId,
		skill_id: input.skillId,
		challenge_type: input.challengeType ?? "conta_direta",
		level: input.level,
		parameters: input.parameters,
		difficulty: createDifficulty(input.level, input.dimensions),
		statement: input.statement,
		answer_type: input.answerType,
		expected_answer: input.expectedAnswer,
		accepted_answers: input.acceptedAnswers ?? [],
		distractors: input.distractors,
		explanation: input.explanation,
		seed: input.seed,
		metadata: {
			sequence_index: input.sequenceIndex,
			derived_seed: derivedSeed,
			structure_key: input.structureKey,
		},
	};
}

export function runGeneration(
	generatorId: GeneratorId,
	level: Level,
	options: GenerateOptions,
	build: (context: GenerationContext) => ExerciseInstance | null,
): ExerciseInstance {
	if (!Number.isInteger(options.seed)) {
		throw new TypeError("A semente deve ser um número inteiro");
	}
	const sequenceIndex = options.sequenceIndex ?? 0;
	if (!Number.isInteger(sequenceIndex) || sequenceIndex < 0) {
		throw new TypeError("sequenceIndex deve ser um inteiro não negativo");
	}

	const derivedSeed = deriveSeed(options.seed, generatorId, sequenceIndex);
	const rng = new Rng(derivedSeed);
	const recentKeys = new Set(options.recentKeys ?? []);
	const context: GenerationContext = {
		level,
		seed: options.seed,
		sequenceIndex,
		derivedSeed,
		rng,
		recentKeys,
	};

	for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
		const instance = build(context);
		if (instance === null) {
			continue;
		}
		const key = instance.metadata.structure_key;
		if (key !== "" && recentKeys.has(key)) {
			continue;
		}
		return validateExercise(instance);
	}

	throw new GenerationError(generatorId, level, MAX_ATTEMPTS);
}
