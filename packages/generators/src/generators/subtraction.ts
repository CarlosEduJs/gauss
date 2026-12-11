import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import type { Level } from "../levels";
import { countSubtractionRegroups, formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import {
	chooseNearBase,
	type NearBase,
	numericDistractors,
	PROXIMITY_UNITS,
	type Proximity,
} from "./shared";

interface Profile {
	maxMinuendo: number;
	maxSubtraendo: number;
	minDiferenca: number;
	maxDiferenca: number;
	maxReagrupamentos: number;
	proximidades: readonly Proximity[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		maxMinuendo: 20,
		maxSubtraendo: 10,
		minDiferenca: 1,
		maxDiferenca: 10,
		maxReagrupamentos: 0,
		proximidades: ["nenhuma"],
	},
	basico: {
		maxMinuendo: 99,
		maxSubtraendo: 50,
		minDiferenca: 5,
		maxDiferenca: 50,
		maxReagrupamentos: 1,
		proximidades: ["nenhuma"],
	},
	intermediario: {
		maxMinuendo: 999,
		maxSubtraendo: 500,
		minDiferenca: 20,
		maxDiferenca: 500,
		maxReagrupamentos: 2,
		proximidades: ["dezena", "centena"],
	},
	avancado: {
		maxMinuendo: 999,
		maxSubtraendo: 999,
		minDiferenca: 1,
		maxDiferenca: 100,
		maxReagrupamentos: 2,
		proximidades: ["dezena", "centena"],
	},
	superior: {
		maxMinuendo: 9999,
		maxSubtraendo: 9999,
		minDiferenca: 50,
		maxDiferenca: 5000,
		maxReagrupamentos: 3,
		proximidades: ["dezena", "centena", "milhar"],
	},
};

interface Compensation extends NearBase {
	target: "minuendo" | "subtraendo";
}

function buildSubtraction(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];

	let minuendo = rng.int(profile.minDiferenca + 1, profile.maxMinuendo);
	let subtraendo = rng.int(1, Math.min(minuendo, profile.maxSubtraendo));

	const requestedProximity = rng.pick(profile.proximidades);
	let compensation: Compensation | null = null;
	if (requestedProximity !== "nenhuma") {
		const target: "minuendo" | "subtraendo" = rng.chance(0.5)
			? "minuendo"
			: "subtraendo";
		const max =
			target === "minuendo" ? profile.maxMinuendo : profile.maxSubtraendo;
		const nearBase = chooseNearBase(
			rng,
			PROXIMITY_UNITS[requestedProximity],
			1,
			max,
		);
		if (nearBase !== null) {
			if (target === "minuendo") {
				minuendo = nearBase.value;
			} else {
				subtraendo = nearBase.value;
			}
			compensation = { ...nearBase, target };
		}
	}

	if (minuendo <= subtraendo) {
		return null;
	}

	const difference = minuendo - subtraendo;
	if (difference < profile.minDiferenca || difference > profile.maxDiferenca) {
		return null;
	}

	const regroups = countSubtractionRegroups(minuendo, subtraendo);
	if (regroups > profile.maxReagrupamentos) {
		return null;
	}

	const proximity: Proximity =
		compensation === null ? "nenhuma" : requestedProximity;

	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(profile.maxMinuendo),
		estrutura: clampDimension(
			proximity !== "nenhuma" ? 4 : difference <= 10 ? 2 : 3,
		),
		etapas: clampDimension(2 + (regroups > 0 ? 1 : 0)),
		reagrupamento: clampDimension(regroups === 0 ? 1 : regroups),
		familiaridade: clampDimension(proximity !== "nenhuma" ? 4 : 2),
		flexibilidade: clampDimension(
			proximity !== "nenhuma" ? 4 : difference <= 10 ? 3 : 2,
		),
		dependencias: level === "avancado" || level === "superior" ? 2 : 1,
	};

	const explanation = buildExplanation(
		minuendo,
		subtraendo,
		difference,
		compensation,
	);

	const place = 10 ** Math.floor(Math.log10(Math.max(1, difference)));

	return makeExercise({
		generatorId: "GER-ARI-002",
		skillId: "ari.subtracao",
		level,
		parameters: {
			max_minuendo: profile.maxMinuendo,
			max_subtraendo: profile.maxSubtraendo,
			min_diferenca: profile.minDiferenca,
			max_diferenca: profile.maxDiferenca,
			max_reagrupamentos: profile.maxReagrupamentos,
			proximidade_base: proximity,
			permite_negativo: false,
			minuendo,
			subtraendo,
			diferenca: difference,
		},
		dimensions,
		statement: `Quanto é ${formatNumber(minuendo)} − ${formatNumber(subtraendo)}?`,
		answerType: "integer",
		expectedAnswer: difference,
		distractors: numericDistractors(difference, rng, [
			1,
			-1,
			2,
			-2,
			place,
			-place,
			subtraendo,
		]),
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `subtracao:${minuendo}-${subtraendo}`,
	});
}

function signed(value: number): string {
	return `${value >= 0 ? "+" : "−"} ${formatNumber(Math.abs(value))}`;
}

function buildExplanation(
	minuendo: number,
	subtraendo: number,
	difference: number,
	compensation: Compensation | null,
): string {
	if (compensation !== null) {
		if (compensation.target === "subtraendo") {
			const delta = compensation.base - compensation.value;
			const partial = minuendo - compensation.base;
			return `Compense ${formatNumber(subtraendo)} para ${formatNumber(compensation.base)}: ${formatNumber(minuendo)} − ${formatNumber(compensation.base)} ${signed(delta)} = ${formatNumber(partial)} ${signed(delta)} = ${formatNumber(difference)}.`;
		}
		const delta = compensation.value - compensation.base;
		const partial = compensation.base - subtraendo;
		return `Compense ${formatNumber(minuendo)} para ${formatNumber(compensation.base)}: ${formatNumber(compensation.base)} − ${formatNumber(subtraendo)} ${signed(delta)} = ${formatNumber(partial)} ${signed(delta)} = ${formatNumber(difference)}.`;
	}

	if (subtraendo >= 10) {
		const rounded = Math.floor(subtraendo / 10) * 10;
		return `Decomponha ${formatNumber(subtraendo)} em ${formatNumber(rounded)} + ${formatNumber(subtraendo - rounded)}: ${formatNumber(minuendo)} − ${formatNumber(rounded)} = ${formatNumber(minuendo - rounded)}, depois retire ${formatNumber(subtraendo - rounded)} para chegar a ${formatNumber(difference)}.`;
	}

	return `Conte a partir de ${formatNumber(subtraendo)} até ${formatNumber(minuendo)}: faltam ${formatNumber(difference)}.`;
}

export const subtractionGenerator: Generator = {
	id: "GER-ARI-002",
	skillId: "ari.subtracao",
	name: "Subtração",
	generate(level, options) {
		return runGeneration("GER-ARI-002", level, options, buildSubtraction);
	},
};
