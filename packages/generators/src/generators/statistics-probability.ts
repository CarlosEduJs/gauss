import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import {
	type Fraction,
	formatFraction,
	fractionIsInteger,
	gcd,
	simplifyFraction,
} from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { fractionDistractors } from "./fraction-shared";

type ProbabilityContext = "urna" | "sorteio_numerico";

interface Profile {
	contexts: readonly ProbabilityContext[];
	minPossible: number;
	maxPossible: number;
	minGcd: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		contexts: ["urna"],
		minPossible: 4,
		maxPossible: 10,
		minGcd: 1,
	},
	basico: {
		contexts: ["urna", "sorteio_numerico"],
		minPossible: 6,
		maxPossible: 20,
		minGcd: 1,
	},
	intermediario: {
		contexts: ["urna", "sorteio_numerico"],
		minPossible: 10,
		maxPossible: 40,
		minGcd: 2,
	},
	avancado: {
		contexts: ["urna", "sorteio_numerico"],
		minPossible: 12,
		maxPossible: 80,
		minGcd: 2,
	},
	superior: {
		contexts: ["urna", "sorteio_numerico"],
		minPossible: 20,
		maxPossible: 150,
		minGcd: 3,
	},
};

function dimensionsFor(
	level: Level,
	possible: number,
	divisor: number,
): DifficultyDimensions {
	const simplified = divisor > 1;
	return {
		magnitude: magnitudeScore(possible),
		estrutura: clampDimension(simplified ? 3 : 2),
		etapas: clampDimension(simplified ? 3 : 2),
		reagrupamento: clampDimension(divisor >= 4 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(simplified ? 3 : 2),
		dependencias: 3,
	};
}

function buildBasicProbability(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const ctx = rng.pick(profile.contexts);
	const possible = rng.int(profile.minPossible, profile.maxPossible);
	const favorable = rng.int(1, possible - 1);
	const divisor = gcd(favorable, possible);
	if (divisor < profile.minGcd) {
		return null;
	}

	const rawFraction: Fraction = { numerator: favorable, denominator: possible };
	const reduced = simplifyFraction(rawFraction);
	if (fractionIsInteger(reduced)) {
		return null;
	}

	const candidates: Fraction[] = [
		{ numerator: favorable, denominator: possible - favorable },
		{ numerator: possible - favorable, denominator: possible },
		{ numerator: reduced.denominator, denominator: reduced.numerator },
		{ numerator: reduced.numerator + 1, denominator: reduced.denominator },
		{ numerator: reduced.numerator, denominator: reduced.denominator + 1 },
	];
	if (divisor > 1) {
		candidates.push(rawFraction);
	}

	const statement =
		ctx === "urna"
			? `Uma urna contém ${formatNumber(possible)} bolas, das quais ${formatNumber(favorable)} ${favorable === 1 ? "é azul" : "são azuis"}. Sorteando uma bola ao acaso, qual é a probabilidade (em fração irredutível) de ela ser azul?`
			: `Ao sortear um número inteiro de 1 a ${formatNumber(possible)}, um evento possui ${formatNumber(favorable)} ${favorable === 1 ? "resultado favorável" : "resultados favoráveis"}. Qual é a probabilidade (em fração irredutível) de ocorrer esse evento?`;

	const simplifyText =
		divisor > 1
			? ` Simplificando por ${formatNumber(divisor)}, obtemos ${formatFraction(reduced)}.`
			: " Essa fração já está na forma irredutível.";

	return makeExercise({
		generatorId: "GER-EST-001",
		skillId: "est.probabilidade-basica",
		level,
		parameters: {
			contexto: ctx,
			favoraveis: favorable,
			possiveis: possible,
			numerador: reduced.numerator,
			denominador: reduced.denominator,
			forma_esperada: "irredutivel",
			max_possiveis: profile.maxPossible,
		},
		dimensions: dimensionsFor(level, possible, divisor),
		statement,
		answerType: "fraction",
		expectedAnswer: formatFraction(reduced),
		acceptedAnswers: [],
		distractors: fractionDistractors(
			reduced,
			candidates,
			"irredutivel",
			rng,
		).map(formatFraction),
		explanation: `Há ${formatNumber(favorable)} ${favorable === 1 ? "caso favorável" : "casos favoráveis"} em um total de ${formatNumber(possible)} ${possible === 1 ? "caso possível" : "casos possíveis"}, formando a fração ${formatNumber(favorable)}/${formatNumber(possible)}.${simplifyText}`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `est:prob:${ctx}:${favorable}:${possible}`,
	});
}

export const statisticsProbabilityGenerator: Generator = {
	id: "GER-EST-001",
	skillId: "est.probabilidade-basica",
	name: "Probabilidade básica",
	generate(level, options) {
		return runGeneration("GER-EST-001", level, options, buildBasicProbability);
	},
};
