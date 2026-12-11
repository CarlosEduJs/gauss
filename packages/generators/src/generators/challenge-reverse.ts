import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { integerDistractorsFromCandidates } from "./fraction-shared";

interface Profile {
	minX: number;
	maxX: number;
	minFactor: number;
	maxFactor: number;
	twoStep: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: { minX: 2, maxX: 15, minFactor: 2, maxFactor: 9, twoStep: false },
	basico: { minX: 3, maxX: 25, minFactor: 3, maxFactor: 12, twoStep: false },
	intermediario: {
		minX: 4,
		maxX: 40,
		minFactor: 4,
		maxFactor: 15,
		twoStep: true,
	},
	avancado: { minX: 6, maxX: 70, minFactor: 5, maxFactor: 20, twoStep: true },
	superior: { minX: 8, maxX: 120, minFactor: 6, maxFactor: 30, twoStep: true },
};

function dimensionsFor(
	level: Level,
	maxVal: number,
	twoStep: boolean,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(twoStep ? 4 : 2),
		etapas: clampDimension(twoStep ? 3 : 2),
		reagrupamento: clampDimension(twoStep ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: 3,
		dependencias: 3,
	};
}

function buildReverse(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const x = rng.int(profile.minX, profile.maxX);
	const factor = rng.int(profile.minFactor, profile.maxFactor);
	const offset = profile.twoStep ? rng.int(2, 20) : 0;
	const target = x * factor + offset;

	const statement = profile.twoStep
		? `Que número multiplicado por ${formatNumber(factor)} e somado a ${formatNumber(offset)} resulta em ${formatNumber(target)}?`
		: `Que número multiplicado por ${formatNumber(factor)} dá ${formatNumber(target)}?`;

	const explanation = profile.twoStep
		? `Fazendo o caminho inverso: (${formatNumber(target)} − ${formatNumber(offset)}) ÷ ${formatNumber(factor)} = ${formatNumber(x)}.`
		: `Fazendo a operação inversa: ${formatNumber(target)} ÷ ${formatNumber(factor)} = ${formatNumber(x)}.`;

	const candidates = [
		x + 1,
		Math.max(1, x - 1),
		x + factor,
		Math.round((target + offset) / factor),
	];

	return makeExercise({
		generatorId: "GER-DES-003",
		skillId: "rac.termos-desconhecidos",
		challengeType: "conta_reversa",
		level,
		parameters: {
			fator: factor,
			deslocamento: offset,
			alvo: target,
			resultado: x,
		},
		dimensions: dimensionsFor(level, target, profile.twoStep),
		statement,
		answerType: "integer",
		expectedAnswer: x,
		acceptedAnswers: [],
		distractors: integerDistractorsFromCandidates(x, candidates, rng, 3, 1),
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `des:rev:${factor}:${offset}:${x}`,
	});
}

export const challengeReverseGenerator: Generator = {
	id: "GER-DES-003",
	skillId: "rac.termos-desconhecidos",
	name: "Conta reversa",
	generate(level, options) {
		return runGeneration("GER-DES-003", level, options, buildReverse);
	},
};
