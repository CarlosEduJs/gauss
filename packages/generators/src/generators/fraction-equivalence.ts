import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { type Fraction, formatFraction, gcd } from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import {
	type FractionForm,
	fractionDistractors,
	integerDistractorsFromCandidates,
} from "./fraction-shared";

type EquivalenceType = "simplificar" | "completar";
type FractionType = "propria" | "impropria";
type Gap = "numerador" | "denominador";

interface Profile {
	minDenominator: number;
	maxDenominator: number;
	fractionTypes: readonly FractionType[];
	maxCommonFactor: number;
	maxMultiplier: number;
	maxTargetValue: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minDenominator: 2,
		maxDenominator: 10,
		fractionTypes: ["propria"],
		maxCommonFactor: 3,
		maxMultiplier: 4,
		maxTargetValue: 12,
	},
	basico: {
		minDenominator: 2,
		maxDenominator: 20,
		fractionTypes: ["propria"],
		maxCommonFactor: 5,
		maxMultiplier: 6,
		maxTargetValue: 40,
	},
	intermediario: {
		minDenominator: 3,
		maxDenominator: 50,
		fractionTypes: ["propria"],
		maxCommonFactor: 10,
		maxMultiplier: 8,
		maxTargetValue: 100,
	},
	avancado: {
		minDenominator: 4,
		maxDenominator: 100,
		fractionTypes: ["propria", "impropria"],
		maxCommonFactor: 20,
		maxMultiplier: 10,
		maxTargetValue: 200,
	},
	superior: {
		minDenominator: 5,
		maxDenominator: 200,
		fractionTypes: ["propria", "impropria"],
		maxCommonFactor: 50,
		maxMultiplier: 12,
		maxTargetValue: 500,
	},
};

function chooseBaseNumerator(
	rng: Rng,
	denominator: number,
	type: FractionType,
): number | null {
	const min = type === "propria" ? 1 : denominator + 1;
	const max = type === "propria" ? denominator - 1 : denominator * 2 - 1;
	const candidates: number[] = [];
	for (let numerator = min; numerator <= max; numerator++) {
		if (gcd(numerator, denominator) === 1) {
			candidates.push(numerator);
		}
	}
	return candidates.length === 0 ? null : rng.pick(candidates);
}

function dimensionsFor(
	level: Level,
	type: EquivalenceType,
	base: Fraction,
	magnitudeValue: number,
): DifficultyDimensions {
	const improper = base.numerator > base.denominator;
	const simplifying = type === "simplificar";
	return {
		magnitude: magnitudeScore(magnitudeValue),
		estrutura: clampDimension(
			simplifying ? (improper ? 4 : 2) : improper ? 3 : 1,
		),
		etapas: clampDimension(simplifying ? 3 : 2),
		reagrupamento: clampDimension(simplifying ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(simplifying ? 3 : 2),
		dependencias: clampDimension(simplifying ? 3 : 2),
	};
}

function buildSimplify(
	context: GenerationContext,
	profile: Profile,
): ExerciseInstance | null {
	const { rng, level } = context;
	const factor = rng.int(2, profile.maxCommonFactor);
	const maxBaseDenominator = Math.floor(profile.maxDenominator / factor);
	if (maxBaseDenominator < profile.minDenominator) {
		return null;
	}
	const denominator = rng.int(profile.minDenominator, maxBaseDenominator);
	const type = rng.pick(profile.fractionTypes);
	const numerator = chooseBaseNumerator(rng, denominator, type);
	if (numerator === null) {
		return null;
	}

	const base: Fraction = { numerator, denominator };
	const original: Fraction = {
		numerator: numerator * factor,
		denominator: denominator * factor,
	};
	if (original.denominator > profile.maxDenominator) {
		return null;
	}

	const form: FractionForm = "irredutivel";
	const distractors = fractionDistractors(
		base,
		[
			original,
			{ numerator: base.numerator, denominator: base.denominator * factor },
			{ numerator: base.numerator * factor, denominator: base.denominator },
			{ numerator: base.denominator, denominator: base.numerator },
			{ numerator: base.numerator + 1, denominator: base.denominator },
			{ numerator: base.numerator, denominator: base.denominator + 1 },
			{
				numerator: original.numerator - 1,
				denominator: original.denominator,
			},
			{
				numerator: original.numerator,
				denominator: original.denominator - 1,
			},
		],
		form,
		rng,
	);

	return makeExercise({
		generatorId: "GER-FRA-002",
		skillId: "rel.fracoes",
		level,
		parameters: {
			tipo: "simplificar",
			numerador_origem: original.numerator,
			denominador_origem: original.denominator,
			fator_comum: factor,
			numerador_simplificado: base.numerator,
			denominador_simplificado: base.denominator,
			forma_esperada: form,
			max_denominador: profile.maxDenominator,
			max_fator_comum: profile.maxCommonFactor,
			tipo_fracao: type,
		},
		dimensions: dimensionsFor(
			level,
			"simplificar",
			base,
			Math.max(original.numerator, original.denominator),
		),
		statement: `Simplifique a fração ${formatFraction(original)}.`,
		answerType: "fraction",
		expectedAnswer: formatFraction(base),
		acceptedAnswers: [],
		distractors: distractors.map(formatFraction),
		explanation: `Simplifique ${formatFraction(original)} dividindo numerador e denominador pelo mesmo fator. O MDC de ${formatNumber(original.numerator)} e ${formatNumber(original.denominator)} é ${formatNumber(factor)}: ${formatNumber(original.numerator)} ÷ ${formatNumber(factor)} = ${formatNumber(base.numerator)} e ${formatNumber(original.denominator)} ÷ ${formatNumber(factor)} = ${formatNumber(base.denominator)}. Logo, ${formatFraction(original)} = ${formatFraction(base)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `fracao-equivalencia:simplificar:${formatFraction(original)}`,
	});
}

function buildComplete(
	context: GenerationContext,
	profile: Profile,
): ExerciseInstance | null {
	const { rng, level } = context;
	const maxBaseDenominator = Math.min(
		profile.maxDenominator,
		Math.floor(profile.maxTargetValue / 2),
	);
	if (maxBaseDenominator < profile.minDenominator) {
		return null;
	}
	const denominator = rng.int(profile.minDenominator, maxBaseDenominator);
	const type = rng.pick(profile.fractionTypes);
	const numerator = chooseBaseNumerator(rng, denominator, type);
	if (numerator === null) {
		return null;
	}

	const base: Fraction = { numerator, denominator };
	const maxMultiplier = Math.min(
		profile.maxMultiplier,
		Math.floor(profile.maxTargetValue / base.numerator),
		Math.floor(profile.maxTargetValue / base.denominator),
	);
	if (maxMultiplier < 2) {
		return null;
	}
	const multiplier = rng.int(2, maxMultiplier);
	const targetNumerator = base.numerator * multiplier;
	const targetDenominator = base.denominator * multiplier;
	if (
		targetNumerator > profile.maxTargetValue ||
		targetDenominator > profile.maxTargetValue
	) {
		return null;
	}

	const gap: Gap = rng.chance(0.5) ? "numerador" : "denominador";
	const knownValue = gap === "numerador" ? targetDenominator : targetNumerator;
	const answer = gap === "numerador" ? targetNumerator : targetDenominator;
	const statement =
		gap === "numerador"
			? `Complete a igualdade: ${formatFraction(base)} = ?/${formatNumber(targetDenominator)}.`
			: `Complete a igualdade: ${formatFraction(base)} = ${formatNumber(targetNumerator)}/?.`;
	const explanation =
		gap === "numerador"
			? `O denominador foi multiplicado por ${formatNumber(multiplier)}: ${formatNumber(base.denominator)} × ${formatNumber(multiplier)} = ${formatNumber(targetDenominator)}. Faça o mesmo com o numerador: ${formatNumber(base.numerator)} × ${formatNumber(multiplier)} = ${formatNumber(answer)}. Logo, ${formatFraction(base)} = ${formatNumber(answer)}/${formatNumber(targetDenominator)}.`
			: `O numerador foi multiplicado por ${formatNumber(multiplier)}: ${formatNumber(base.numerator)} × ${formatNumber(multiplier)} = ${formatNumber(targetNumerator)}. Faça o mesmo com o denominador: ${formatNumber(base.denominator)} × ${formatNumber(multiplier)} = ${formatNumber(answer)}. Logo, ${formatFraction(base)} = ${formatNumber(targetNumerator)}/${formatNumber(answer)}.`;

	return makeExercise({
		generatorId: "GER-FRA-002",
		skillId: "rel.fracoes",
		level,
		parameters: {
			tipo: "completar",
			numerador_origem: base.numerator,
			denominador_origem: base.denominator,
			multiplicador: multiplier,
			lacuna: gap,
			valor_conhecido: knownValue,
			valor_alvo: answer,
			numerador_alvo: targetNumerator,
			denominador_alvo: targetDenominator,
			max_valor_alvo: profile.maxTargetValue,
			max_denominador: profile.maxDenominator,
			tipo_fracao: type,
		},
		dimensions: dimensionsFor(
			level,
			"completar",
			base,
			Math.max(targetNumerator, targetDenominator),
		),
		statement,
		answerType: "integer",
		expectedAnswer: answer,
		acceptedAnswers: [],
		distractors: integerDistractorsFromCandidates(
			answer,
			[
				answer + 1,
				answer - 1,
				answer + multiplier,
				answer - multiplier,
				knownValue + multiplier,
				knownValue - multiplier,
				knownValue + 1,
				knownValue - 1,
				targetNumerator,
				targetDenominator,
			],
			rng,
		),
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `fracao-equivalencia:completar:${formatFraction(base)}:${multiplier}:${gap}`,
	});
}

function buildFractionEquivalence(
	context: GenerationContext,
): ExerciseInstance | null {
	const profile = PROFILES[context.level];
	const type: EquivalenceType = context.rng.chance(0.5)
		? "simplificar"
		: "completar";
	return type === "simplificar"
		? buildSimplify(context, profile)
		: buildComplete(context, profile);
}

export const fractionEquivalenceGenerator: Generator = {
	id: "GER-FRA-002",
	skillId: "rel.fracoes",
	name: "Equivalência e simplificação",
	generate(level, options) {
		return runGeneration(
			"GER-FRA-002",
			level,
			options,
			buildFractionEquivalence,
		);
	},
};
