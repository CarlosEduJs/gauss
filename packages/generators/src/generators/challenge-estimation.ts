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
	minOp: number;
	maxOp: number;
	toleranceRatio: number;
	allowMultiplication: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minOp: 18,
		maxOp: 95,
		toleranceRatio: 0.25,
		allowMultiplication: false,
	},
	basico: {
		minOp: 22,
		maxOp: 250,
		toleranceRatio: 0.2,
		allowMultiplication: true,
	},
	intermediario: {
		minOp: 35,
		maxOp: 650,
		toleranceRatio: 0.18,
		allowMultiplication: true,
	},
	avancado: {
		minOp: 45,
		maxOp: 1500,
		toleranceRatio: 0.15,
		allowMultiplication: true,
	},
	superior: {
		minOp: 65,
		maxOp: 4000,
		toleranceRatio: 0.12,
		allowMultiplication: true,
	},
};

function dimensionsFor(
	level: Level,
	exact: number,
	usesMult: boolean,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(exact),
		estrutura: clampDimension(usesMult ? 3 : 2),
		etapas: 2,
		reagrupamento: 2,
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: 3,
		dependencias: 2,
	};
}

function buildContinuousEstimation(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const useMult = profile.allowMultiplication && rng.chance(0.5);

	let a = 0;
	let b = 0;
	let exact = 0;
	let expr = "";

	if (useMult) {
		a = rng.int(12, Math.min(280, profile.maxOp));
		b = rng.int(11, 89);
		exact = a * b;
		expr = `${formatNumber(a)} × ${formatNumber(b)}`;
	} else {
		a = rng.int(profile.minOp, profile.maxOp);
		b = rng.int(profile.minOp, profile.maxOp);
		exact = a + b;
		expr = `${formatNumber(a)} + ${formatNumber(b)}`;
	}

	const tolerance = Math.max(10, Math.round(exact * profile.toleranceRatio));
	const candidates = [
		exact + tolerance * 2,
		Math.max(1, exact - tolerance * 2),
		exact * 10,
		Math.max(1, Math.round(exact / 10)),
	];

	return makeExercise({
		generatorId: "GER-DES-002",
		skillId: "est.estimativas",
		challengeType: "estimativa",
		level,
		parameters: {
			a,
			b,
			valor_exato: exact,
			tolerancia: tolerance,
		},
		dimensions: dimensionsFor(level, exact, useMult),
		statement: `Estime o resultado de ${expr} (quanto mais perto do valor exato, maior a pontuação).`,
		answerType: "integer",
		expectedAnswer: exact,
		acceptedAnswers: [],
		distractors: integerDistractorsFromCandidates(exact, candidates, rng, 3, 1),
		explanation: `O valor exato de ${expr} é ${formatNumber(exact)}. Respostas dentro da margem de ±${formatNumber(tolerance)} recebem pontuação por proximidade.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `des:est:${expr}`,
	});
}

export const challengeEstimationGenerator: Generator = {
	id: "GER-DES-002",
	skillId: "est.estimativas",
	name: "Estimativa contínua",
	generate(level, options) {
		return runGeneration(
			"GER-DES-002",
			level,
			options,
			buildContinuousEstimation,
		);
	},
};
