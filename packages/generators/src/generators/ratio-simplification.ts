import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { gcd } from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import {
	formatRatio,
	pickCoprimePair,
	type Ratio,
	ratioDistractors,
} from "./ratio-shared";

type RatioType = "parte_parte" | "parte_todo";

interface Profile {
	types: readonly RatioType[];
	minTerm: number;
	maxTerm: number;
	minFactor: number;
	maxFactor: number;
	maxDisplayed: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["parte_parte"],
		minTerm: 1,
		maxTerm: 5,
		minFactor: 2,
		maxFactor: 3,
		maxDisplayed: 15,
	},
	basico: {
		types: ["parte_parte"],
		minTerm: 1,
		maxTerm: 8,
		minFactor: 2,
		maxFactor: 5,
		maxDisplayed: 40,
	},
	intermediario: {
		types: ["parte_parte", "parte_todo"],
		minTerm: 2,
		maxTerm: 12,
		minFactor: 2,
		maxFactor: 10,
		maxDisplayed: 120,
	},
	avancado: {
		types: ["parte_parte", "parte_todo"],
		minTerm: 2,
		maxTerm: 20,
		minFactor: 3,
		maxFactor: 15,
		maxDisplayed: 300,
	},
	superior: {
		types: ["parte_parte", "parte_todo"],
		minTerm: 3,
		maxTerm: 30,
		minFactor: 4,
		maxFactor: 25,
		maxDisplayed: 750,
	},
};

function dimensionsFor(
	level: Level,
	type: RatioType,
	valueA: number,
	valueB: number,
	factor: number,
): DifficultyDimensions {
	const isPartWhole = type === "parte_todo";
	return {
		magnitude: magnitudeScore(Math.max(valueA, valueB)),
		estrutura: clampDimension(isPartWhole ? 3 : 2),
		etapas: clampDimension(factor >= 6 ? 3 : 2),
		reagrupamento: clampDimension(factor >= 4 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(isPartWhole ? 3 : 2),
		dependencias: clampDimension(factor >= 6 ? 3 : 2),
	};
}

function buildRatioSimplification(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);

	let antecedent: number;
	let consequent: number;
	if (type === "parte_parte") {
		const pair = pickCoprimePair(rng, profile.minTerm, profile.maxTerm);
		if (pair === null) {
			return null;
		}
		antecedent = pair.antecedent;
		consequent = pair.consequent;
	} else {
		const partA = rng.int(profile.minTerm, profile.maxTerm - 1);
		const partB = rng.int(1, profile.maxTerm - partA);
		const total = partA + partB;
		if (partA >= total || gcd(partA, total) !== 1) {
			return null;
		}
		antecedent = partA;
		consequent = total;
	}

	const maxAllowedFactor = Math.min(
		profile.maxFactor,
		Math.floor(profile.maxDisplayed / Math.max(antecedent, consequent)),
	);
	if (maxAllowedFactor < profile.minFactor) {
		return null;
	}
	const factor = rng.int(profile.minFactor, maxAllowedFactor);
	const valueA = antecedent * factor;
	const valueB = consequent * factor;
	if (valueA > profile.maxDisplayed || valueB > profile.maxDisplayed) {
		return null;
	}

	const reduced: Ratio = { antecedent, consequent };
	const candidates: Ratio[] = [
		{ antecedent: consequent, consequent: antecedent },
		{ antecedent: antecedent + 1, consequent },
		{ antecedent, consequent: consequent + 1 },
		{ antecedent: valueA, consequent: consequent },
		{ antecedent: antecedent, consequent: valueB },
	];
	if (valueA > 2 && valueB > 2) {
		const delta = Math.min(valueA - 1, valueB - 1, factor);
		candidates.push({
			antecedent: valueA - delta,
			consequent: valueB - delta,
		});
	}

	const statement =
		type === "parte_parte"
			? `Escreva a razão de ${formatNumber(valueA)} para ${formatNumber(valueB)} na forma irredutível.`
			: `Em um grupo com ${formatNumber(valueA)} itens de um total de ${formatNumber(valueB)}, qual é a razão parte-todo na forma irredutível?`;

	const explanation =
		type === "parte_parte"
			? `A razão inicial é ${formatNumber(valueA)}:${formatNumber(valueB)}. Dividindo ambos os termos pelo máximo divisor comum (${formatNumber(factor)}), obtemos ${formatRatio(reduced)}.`
			: `A razão entre a parte e o total é ${formatNumber(valueA)}:${formatNumber(valueB)}. Dividindo ambos os termos por ${formatNumber(factor)}, obtemos ${formatRatio(reduced)}.`;

	return makeExercise({
		generatorId: "GER-RAZ-001",
		skillId: "rel.razoes",
		level,
		parameters: {
			tipo: type,
			valor_a: valueA,
			valor_b: valueB,
			antecedente: antecedent,
			consequente: consequent,
			fator_simplificacao: factor,
			forma_esperada: "irredutivel",
			max_termo: profile.maxDisplayed,
		},
		dimensions: dimensionsFor(level, type, valueA, valueB, factor),
		statement,
		answerType: "ratio",
		expectedAnswer: formatRatio(reduced),
		acceptedAnswers: [],
		distractors: ratioDistractors(reduced, candidates, rng),
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `raz:simpl:${type}:${valueA}:${valueB}`,
	});
}

export const ratioSimplificationGenerator: Generator = {
	id: "GER-RAZ-001",
	skillId: "rel.razoes",
	name: "Representação e simplificação de razões",
	generate(level, options) {
		return runGeneration(
			"GER-RAZ-001",
			level,
			options,
			buildRatioSimplification,
		);
	},
};
