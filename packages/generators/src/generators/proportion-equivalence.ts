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
import {
	formatRatio,
	pickCoprimePair,
	type Ratio,
	ratioDistractors,
} from "./ratio-shared";

interface Profile {
	minBase: number;
	maxBase: number;
	minRefFactor: number;
	maxRefFactor: number;
	minAnsFactor: number;
	maxAnsFactor: number;
	maxTerm: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minBase: 1,
		maxBase: 4,
		minRefFactor: 1,
		maxRefFactor: 1,
		minAnsFactor: 2,
		maxAnsFactor: 4,
		maxTerm: 20,
	},
	basico: {
		minBase: 1,
		maxBase: 6,
		minRefFactor: 1,
		maxRefFactor: 2,
		minAnsFactor: 2,
		maxAnsFactor: 6,
		maxTerm: 50,
	},
	intermediario: {
		minBase: 2,
		maxBase: 9,
		minRefFactor: 2,
		maxRefFactor: 4,
		minAnsFactor: 3,
		maxAnsFactor: 10,
		maxTerm: 120,
	},
	avancado: {
		minBase: 2,
		maxBase: 15,
		minRefFactor: 2,
		maxRefFactor: 6,
		minAnsFactor: 3,
		maxAnsFactor: 12,
		maxTerm: 300,
	},
	superior: {
		minBase: 3,
		maxBase: 20,
		minRefFactor: 3,
		maxRefFactor: 10,
		minAnsFactor: 4,
		maxAnsFactor: 20,
		maxTerm: 600,
	},
};

function dimensionsFor(
	level: Level,
	maxTerm: number,
	refFactor: number,
): DifficultyDimensions {
	const needsSimplification = refFactor > 1;
	return {
		magnitude: magnitudeScore(maxTerm),
		estrutura: clampDimension(needsSimplification ? 4 : 3),
		etapas: clampDimension(needsSimplification ? 3 : 2),
		reagrupamento: clampDimension(needsSimplification ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(needsSimplification ? 4 : 3),
		dependencias: 3,
	};
}

function buildProportionEquivalence(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const base = pickCoprimePair(rng, profile.minBase, profile.maxBase);
	if (base === null) {
		return null;
	}

	const maxBaseTerm = Math.max(base.antecedent, base.consequent);
	const maxRefFactor = Math.min(
		profile.maxRefFactor,
		Math.floor(profile.maxTerm / maxBaseTerm),
	);
	const maxAnsFactor = Math.min(
		profile.maxAnsFactor,
		Math.floor(profile.maxTerm / maxBaseTerm),
	);
	if (
		maxRefFactor < profile.minRefFactor ||
		maxAnsFactor < profile.minAnsFactor
	) {
		return null;
	}

	const refFactor = rng.int(profile.minRefFactor, maxRefFactor);
	const ansFactor = rng.int(profile.minAnsFactor, maxAnsFactor);
	if (refFactor === ansFactor) {
		return null;
	}

	const reference: Ratio = {
		antecedent: base.antecedent * refFactor,
		consequent: base.consequent * refFactor,
	};
	const answer: Ratio = {
		antecedent: base.antecedent * ansFactor,
		consequent: base.consequent * ansFactor,
	};

	const additiveShift = rng.int(1, 5);
	const distractorCandidates: Ratio[] = [
		{
			antecedent: reference.antecedent + additiveShift,
			consequent: reference.consequent + additiveShift,
		},
		{
			antecedent: answer.consequent,
			consequent: answer.antecedent,
		},
		{
			antecedent: answer.antecedent,
			consequent: answer.consequent + 1,
		},
		{
			antecedent: answer.antecedent + 1,
			consequent: answer.consequent,
		},
		{
			antecedent: answer.antecedent,
			consequent: Math.max(1, answer.consequent - 1),
		},
	];

	const distractors = ratioDistractors(
		answer,
		distractorCandidates,
		rng,
		profile.maxTerm,
		3,
	);
	if (distractors.length !== 3) {
		return null;
	}

	const allOptions = rng.shuffle([formatRatio(answer), ...distractors]);
	const maxObserved = Math.max(
		reference.antecedent,
		reference.consequent,
		answer.antecedent,
		answer.consequent,
	);

	return makeExercise({
		generatorId: "GER-PRO-002",
		skillId: "rel.proporcoes",
		level,
		parameters: {
			referencia_a: reference.antecedent,
			referencia_b: reference.consequent,
			candidatos: allOptions,
			resposta: formatRatio(answer),
			forma_esperada: "equivalente",
			fator_equivalente: ansFactor,
			max_termo: profile.maxTerm,
		},
		dimensions: dimensionsFor(level, maxObserved, refFactor),
		statement: `Qual razão forma uma proporção equivalente a ${formatRatio(reference)}: ${allOptions.join(", ")}?`,
		answerType: "ratio",
		expectedAnswer: formatRatio(answer),
		acceptedAnswers: [],
		distractors,
		explanation: `A razão ${formatRatio(reference)} na forma irredutível é ${formatRatio(base)}. Entre as opções, apenas ${formatRatio(answer)} simplifica para ${formatRatio(base)} (multiplicando por ${formatNumber(ansFactor)}), formando uma proporção equivalente.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `pro:equiv:${formatRatio(reference)}:${formatRatio(answer)}`,
	});
}

export const proportionEquivalenceGenerator: Generator = {
	id: "GER-PRO-002",
	skillId: "rel.proporcoes",
	name: "Equivalência de proporções",
	generate(level, options) {
		return runGeneration(
			"GER-PRO-002",
			level,
			options,
			buildProportionEquivalence,
		);
	},
};
