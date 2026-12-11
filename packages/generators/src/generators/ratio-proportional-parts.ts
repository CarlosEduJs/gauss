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
import { formatRatio, pickCoprimePair } from "./ratio-shared";

type ProportionalPartsType = "parte_pelo_total" | "parte_pela_outra";

interface Profile {
	types: readonly ProportionalPartsType[];
	minTerm: number;
	maxTerm: number;
	minFactor: number;
	maxFactor: number;
	maxTotal: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["parte_pela_outra"],
		minTerm: 1,
		maxTerm: 4,
		minFactor: 2,
		maxFactor: 5,
		maxTotal: 40,
	},
	basico: {
		types: ["parte_pela_outra", "parte_pelo_total"],
		minTerm: 1,
		maxTerm: 6,
		minFactor: 2,
		maxFactor: 8,
		maxTotal: 100,
	},
	intermediario: {
		types: ["parte_pela_outra", "parte_pelo_total"],
		minTerm: 2,
		maxTerm: 9,
		minFactor: 3,
		maxFactor: 15,
		maxTotal: 300,
	},
	avancado: {
		types: ["parte_pela_outra", "parte_pelo_total"],
		minTerm: 2,
		maxTerm: 15,
		minFactor: 4,
		maxFactor: 30,
		maxTotal: 1000,
	},
	superior: {
		types: ["parte_pela_outra", "parte_pelo_total"],
		minTerm: 3,
		maxTerm: 25,
		minFactor: 5,
		maxFactor: 60,
		maxTotal: 3000,
	},
};

function dimensionsFor(
	level: Level,
	type: ProportionalPartsType,
	total: number,
	sumParts: number,
	factor: number,
): DifficultyDimensions {
	const byTotal = type === "parte_pelo_total";
	return {
		magnitude: magnitudeScore(total),
		estrutura: clampDimension(byTotal ? 3 : 2),
		etapas: clampDimension(byTotal ? 3 : 2),
		reagrupamento: clampDimension(sumParts >= 10 || factor >= 10 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(byTotal ? 3 : 2),
		dependencias: 3,
	};
}

function buildProportionalParts(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	const ratio = pickCoprimePair(rng, profile.minTerm, profile.maxTerm);
	if (ratio === null) {
		return null;
	}

	const sumParts = ratio.antecedent + ratio.consequent;
	const maxAllowedFactor = Math.min(
		profile.maxFactor,
		Math.floor(profile.maxTotal / sumParts),
	);
	if (maxAllowedFactor < profile.minFactor) {
		return null;
	}
	const factor = rng.int(profile.minFactor, maxAllowedFactor);
	const partA = ratio.antecedent * factor;
	const partB = ratio.consequent * factor;
	const total = partA + partB;
	if (total > profile.maxTotal) {
		return null;
	}

	const target = rng.chance(0.5) ? "a" : "b";
	const result = target === "a" ? partA : partB;
	const otherPart = target === "a" ? partB : partA;
	const targetTerm = target === "a" ? ratio.antecedent : ratio.consequent;
	const knownTerm = target === "a" ? ratio.consequent : ratio.antecedent;

	const candidates = [
		otherPart,
		factor,
		targetTerm * (factor + 1),
		targetTerm * Math.max(1, factor - 1),
		otherPart + Math.abs(ratio.antecedent - ratio.consequent),
		Math.round(total / targetTerm),
	];

	const ratioText = formatRatio(ratio);
	const statement =
		type === "parte_pelo_total"
			? `Um total de ${formatNumber(total)} é dividido na razão ${ratioText}. Quanto vale a ${target === "a" ? "primeira" : "segunda"} parte?`
			: `Duas quantidades estão na razão ${ratioText}. Se a ${target === "a" ? "segunda" : "primeira"} parte vale ${formatNumber(otherPart)}, quanto vale a ${target === "a" ? "primeira" : "segunda"} parte?`;

	const explanation =
		type === "parte_pelo_total"
			? `A razão ${ratioText} tem ${formatNumber(sumParts)} partes no total (${formatNumber(ratio.antecedent)} + ${formatNumber(ratio.consequent)}). Cada parte vale ${formatNumber(total)} ÷ ${formatNumber(sumParts)} = ${formatNumber(factor)}. Logo, a parte procurada vale ${formatNumber(targetTerm)} × ${formatNumber(factor)} = ${formatNumber(result)}.`
			: `A parte conhecida corresponde a ${formatNumber(knownTerm)} partes da razão, então cada parte vale ${formatNumber(otherPart)} ÷ ${formatNumber(knownTerm)} = ${formatNumber(factor)}. Logo, a outra parte vale ${formatNumber(targetTerm)} × ${formatNumber(factor)} = ${formatNumber(result)}.`;

	return makeExercise({
		generatorId: "GER-RAZ-002",
		skillId: "rel.razoes",
		level,
		parameters: {
			tipo: type,
			razao_a: ratio.antecedent,
			razao_b: ratio.consequent,
			fator: factor,
			parte_a: partA,
			parte_b: partB,
			total,
			alvo: target,
			resultado: result,
			max_total: profile.maxTotal,
		},
		dimensions: dimensionsFor(level, type, total, sumParts, factor),
		statement,
		answerType: "integer",
		expectedAnswer: result,
		acceptedAnswers: [],
		distractors: integerDistractorsFromCandidates(
			result,
			candidates,
			rng,
			3,
			1,
		),
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `raz:partes:${type}:${ratioText}:${factor}:${target}`,
	});
}

export const ratioProportionalPartsGenerator: Generator = {
	id: "GER-RAZ-002",
	skillId: "rel.razoes",
	name: "Divisão em partes proporcionais",
	generate(level, options) {
		return runGeneration("GER-RAZ-002", level, options, buildProportionalParts);
	},
};
