import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import type { Level } from "../levels";
import { digitsOf, formatNumber, product } from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { numericDistractors } from "./shared";

type Estrutura =
	| "tabuada"
	| "fator_simples"
	| "dezena"
	| "decomponivel"
	| "proximo_de_100"
	| "compensavel";

interface Profile {
	numFatores: readonly [number, number];
	maxFator: number;
	maxDigitos: number;
	maxProduto: number;
	estruturas: readonly Estrutura[];
	maxEtapas: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		numFatores: [2, 2],
		maxFator: 10,
		maxDigitos: 1,
		maxProduto: 100,
		estruturas: ["tabuada", "fator_simples"],
		maxEtapas: 3,
	},
	basico: {
		numFatores: [2, 2],
		maxFator: 99,
		maxDigitos: 2,
		maxProduto: 1000,
		estruturas: ["tabuada", "fator_simples", "dezena"],
		maxEtapas: 3,
	},
	intermediario: {
		numFatores: [2, 2],
		maxFator: 999,
		maxDigitos: 3,
		maxProduto: 10000,
		estruturas: ["decomponivel", "fator_simples", "dezena"],
		maxEtapas: 3,
	},
	avancado: {
		numFatores: [2, 3],
		maxFator: 999,
		maxDigitos: 3,
		maxProduto: 100000,
		estruturas: ["decomponivel", "proximo_de_100", "compensavel"],
		maxEtapas: 4,
	},
	superior: {
		numFatores: [3, 3],
		maxFator: 9999,
		maxDigitos: 4,
		maxProduto: 1000000,
		estruturas: ["decomponivel", "proximo_de_100", "compensavel"],
		maxEtapas: 4,
	},
};

const SPECIAL_FACTORS: Partial<Record<Estrutura, readonly number[]>> = {
	fator_simples: [5, 9, 10, 11, 25, 100],
	decomponivel: [12, 14, 15, 16, 18, 20, 24, 25, 30, 32, 36, 40, 48, 64],
	compensavel: [25, 50, 99, 100, 101, 125, 200, 500],
};

const STRUCTURE_SCORE: Record<Estrutura, number> = {
	tabuada: 1,
	fator_simples: 2,
	dezena: 3,
	decomponivel: 3,
	proximo_de_100: 4,
	compensavel: 4,
};

function chooseSpecialFactor(
	structure: Estrutura,
	rng: Rng,
	profile: Profile,
): number | null {
	const digitCap = 10 ** profile.maxDigitos - 1;
	const cap = Math.min(profile.maxFator, digitCap);

	if (structure === "proximo_de_100") {
		const candidates = [98, 99, 101, 102].filter(
			(value) => value >= 2 && value <= cap,
		);
		return candidates.length === 0 ? null : rng.pick(candidates);
	}

	if (structure === "dezena") {
		const maxMultiple = Math.floor(cap / 10);
		return maxMultiple < 1 ? null : 10 * rng.int(1, maxMultiple);
	}

	const pool = SPECIAL_FACTORS[structure];
	if (pool === undefined) {
		return null;
	}
	const candidates = pool.filter((value) => value >= 2 && value <= cap);
	return candidates.length === 0 ? null : rng.pick(candidates);
}

function buildMultiplication(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const numFactors = rng.int(profile.numFatores[0], profile.numFatores[1]);
	const structure = rng.pick(profile.estruturas);
	const factors: number[] = [];

	if (structure === "tabuada") {
		const cap = Math.min(10, profile.maxFator);
		for (let index = 0; index < numFactors; index++) {
			factors.push(rng.int(2, cap));
		}
	} else {
		const special = chooseSpecialFactor(structure, rng, profile);
		if (special === null) {
			return null;
		}
		const specialIndex = rng.int(0, numFactors - 1);
		const digitCap = 10 ** profile.maxDigitos - 1;
		let runningProduct = 1;

		for (let index = 0; index < numFactors; index++) {
			if (index === specialIndex) {
				factors.push(special);
				runningProduct *= special;
				continue;
			}
			const budget = Math.floor(profile.maxProduto / runningProduct);
			const cap = Math.min(profile.maxFator, digitCap, budget);
			if (cap < 2) {
				return null;
			}
			const factor = rng.int(2, cap);
			factors.push(factor);
			runningProduct *= factor;
		}
	}

	if (
		factors.some(
			(factor) =>
				factor < 2 ||
				factor > profile.maxFator ||
				digitsOf(factor) > profile.maxDigitos,
		)
	) {
		return null;
	}

	const total = product(factors);
	if (total > profile.maxProduto) {
		return null;
	}

	const steps = structure === "tabuada" ? 1 : numFactors + 1;
	if (steps > profile.maxEtapas) {
		return null;
	}

	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(total),
		estrutura: clampDimension(STRUCTURE_SCORE[structure]),
		etapas: clampDimension(steps),
		reagrupamento: 1,
		familiaridade: clampDimension(STRUCTURE_SCORE[structure]),
		flexibilidade: clampDimension(
			structure === "proximo_de_100" || structure === "compensavel" ? 4 : 2,
		),
		dependencias: 2,
	};

	const expression = factors.map(formatNumber).join(" × ");
	const offsets = [
		1,
		-1,
		2,
		-2,
		10,
		-10,
		...(factors[0] === undefined ? [] : [factors[0]]),
	];

	return makeExercise({
		generatorId: "GER-ARI-003",
		skillId: "ari.multiplicacao",
		level,
		parameters: {
			num_fatores: numFactors,
			max_fator: profile.maxFator,
			max_digitos: profile.maxDigitos,
			max_produto: profile.maxProduto,
			max_etapas: profile.maxEtapas,
			estrutura: structure,
			fatores: factors,
		},
		dimensions,
		statement: `Quanto é ${expression}?`,
		answerType: "integer",
		expectedAnswer: total,
		distractors: numericDistractors(total, rng, offsets),
		explanation: buildExplanation(factors, total, structure),
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `multiplicacao:${[...factors].sort((left, right) => left - right).join("×")}`,
	});
}

function buildExplanation(
	factors: readonly number[],
	total: number,
	structure: Estrutura,
): string {
	if (structure === "tabuada") {
		return `Use a tabuada: ${factors.map(formatNumber).join(" × ")} = ${formatNumber(total)}.`;
	}

	if (structure === "proximo_de_100") {
		const near = factors.find((factor) => Math.abs(factor - 100) <= 2);
		if (near !== undefined) {
			const delta = near - 100;
			const rest = total / near;
			const baseProduct = 100 * rest;
			const adjustment = Math.abs(delta) * rest;
			const signal = delta >= 0 ? "+" : "−";
			return `${formatNumber(near)} × ${formatNumber(rest)} = (100 ${signal} ${formatNumber(Math.abs(delta))}) × ${formatNumber(rest)} = ${formatNumber(baseProduct)} ${signal} ${formatNumber(adjustment)} = ${formatNumber(total)}.`;
		}
	}

	const factor = factors[0] as number;
	const tens = Math.floor(factor / 10) * 10;
	const units = factor - tens;
	const rest = total / factor;

	if (tens > 0 && units > 0) {
		return `Decomponha ${formatNumber(factor)} em ${formatNumber(tens)} + ${formatNumber(units)}: (${formatNumber(tens)} + ${formatNumber(units)}) × ${formatNumber(rest)} = ${formatNumber(tens * rest)} + ${formatNumber(units * rest)} = ${formatNumber(total)}.`;
	}

	return `Multiplique por partes: ${factors.map(formatNumber).join(" × ")} = ${formatNumber(total)}.`;
}

export const multiplicationGenerator: Generator = {
	id: "GER-ARI-003",
	skillId: "ari.multiplicacao",
	name: "Multiplicação",
	generate(level, options) {
		return runGeneration("GER-ARI-003", level, options, buildMultiplication);
	},
};
