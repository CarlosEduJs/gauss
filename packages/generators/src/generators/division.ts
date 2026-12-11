import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import type { Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	AnswerValue,
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { numericDistractors } from "./shared";

type Estrutura =
	| "tabuada"
	| "divisor_dezena"
	| "decomponivel"
	| "simplificavel";

interface Profile {
	maxDividendo: number;
	maxDivisor: number;
	minDivisor: number;
	maxQuociente: number;
	exato: boolean;
	maxResto: number;
	estruturas: readonly Estrutura[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		maxDividendo: 50,
		maxDivisor: 5,
		minDivisor: 2,
		maxQuociente: 10,
		exato: true,
		maxResto: 0,
		estruturas: ["tabuada"],
	},
	basico: {
		maxDividendo: 100,
		maxDivisor: 10,
		minDivisor: 2,
		maxQuociente: 20,
		exato: true,
		maxResto: 0,
		estruturas: ["tabuada", "divisor_dezena"],
	},
	intermediario: {
		maxDividendo: 1000,
		maxDivisor: 50,
		minDivisor: 2,
		maxQuociente: 100,
		exato: true,
		maxResto: 0,
		estruturas: ["divisor_dezena", "decomponivel"],
	},
	avancado: {
		maxDividendo: 10000,
		maxDivisor: 100,
		minDivisor: 2,
		maxQuociente: 500,
		exato: true,
		maxResto: 0,
		estruturas: ["simplificavel"],
	},
	superior: {
		maxDividendo: 10000,
		maxDivisor: 100,
		minDivisor: 2,
		maxQuociente: 500,
		exato: true,
		maxResto: 9,
		estruturas: ["simplificavel", "decomponivel"],
	},
};

const STRUCTURE_SCORE: Record<Estrutura, number> = {
	tabuada: 1,
	divisor_dezena: 2,
	decomponivel: 3,
	simplificavel: 4,
};

const SIMPLE_DIVISORS = [12, 15, 16, 18, 20, 24, 25, 36, 48, 64];

function buildDivision(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const structure = rng.pick(profile.estruturas);
	const allowRemainder = level === "superior" && rng.chance(0.5);

	let divisor: number;
	let minQuotient = 1;

	if (structure === "tabuada") {
		divisor = rng.int(2, Math.min(10, profile.maxDivisor));
	} else if (structure === "divisor_dezena") {
		const maxMultiple = Math.floor(profile.maxDivisor / 10);
		if (maxMultiple < 1) {
			return null;
		}
		divisor = 10 * rng.int(1, maxMultiple);
	} else if (structure === "simplificavel") {
		const candidates = SIMPLE_DIVISORS.filter(
			(value) => value >= profile.minDivisor && value <= profile.maxDivisor,
		);
		divisor =
			candidates.length > 0
				? rng.pick(candidates)
				: rng.int(profile.minDivisor, profile.maxDivisor);
	} else {
		divisor = rng.int(profile.minDivisor, profile.maxDivisor);
		minQuotient = Math.min(10, profile.maxQuociente);
	}

	if (divisor < profile.minDivisor || divisor > profile.maxDivisor) {
		return null;
	}

	const maxQuotient =
		structure === "tabuada"
			? Math.min(10, profile.maxQuociente)
			: profile.maxQuociente;
	const quotient = rng.int(minQuotient, maxQuotient);
	const remainder = allowRemainder
		? rng.int(1, Math.min(profile.maxResto, divisor - 1))
		: 0;
	const dividend = divisor * quotient + remainder;

	if (dividend > profile.maxDividendo || dividend < 1) {
		return null;
	}

	const exact = remainder === 0;
	const levelBoost = level === "superior" ? 1 : 0;
	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(dividend),
		estrutura: clampDimension(STRUCTURE_SCORE[structure] + levelBoost),
		etapas: clampDimension(divisor >= 10 ? 3 : 2),
		reagrupamento: 1,
		familiaridade: clampDimension(STRUCTURE_SCORE[structure] + levelBoost),
		flexibilidade: clampDimension(structure === "simplificavel" ? 4 : 2),
		dependencias: level === "superior" ? 3 : 2,
	};

	if (!exact) {
		return makeExercise({
			generatorId: "GER-ARI-004",
			skillId: "ari.divisao",
			level,
			parameters: {
				max_dividendo: profile.maxDividendo,
				max_divisor: profile.maxDivisor,
				min_divisor: profile.minDivisor,
				max_quociente: profile.maxQuociente,
				exato: false,
				max_resto: profile.maxResto,
				estrutura: structure,
				dividendo: dividend,
				divisor,
				quociente: quotient,
				resto: remainder,
			},
			dimensions,
			statement: `Qual é o quociente e o resto de ${formatNumber(dividend)} ÷ ${formatNumber(divisor)}?`,
			answerType: "term_set",
			expectedAnswer: [quotient, remainder],
			distractors: remainderDistractors(quotient, remainder, divisor),
			explanation: `${formatNumber(divisor)} × ${formatNumber(quotient)} = ${formatNumber(divisor * quotient)}. Sobram ${formatNumber(remainder)}: ${formatNumber(dividend)} − ${formatNumber(divisor * quotient)} = ${formatNumber(remainder)}. Logo, o quociente é ${formatNumber(quotient)} e o resto é ${formatNumber(remainder)}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `divisao:${dividend}/${divisor}`,
		});
	}

	return makeExercise({
		generatorId: "GER-ARI-004",
		skillId: "ari.divisao",
		level,
		parameters: {
			max_dividendo: profile.maxDividendo,
			max_divisor: profile.maxDivisor,
			min_divisor: profile.minDivisor,
			max_quociente: profile.maxQuociente,
			exato: true,
			max_resto: profile.maxResto,
			estrutura: structure,
			dividendo: dividend,
			divisor,
			quociente: quotient,
			resto: 0,
		},
		dimensions,
		statement: `Quanto é ${formatNumber(dividend)} ÷ ${formatNumber(divisor)}?`,
		answerType: "integer",
		expectedAnswer: quotient,
		distractors: numericDistractors(quotient, rng, [
			1,
			-1,
			divisor,
			-divisor,
			10,
			-10,
		]),
		explanation: buildExactExplanation(dividend, divisor, quotient),
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `divisao:${dividend}/${divisor}`,
	});
}

function buildExactExplanation(
	dividend: number,
	divisor: number,
	quotient: number,
): string {
	if (quotient >= 10) {
		const tens = Math.floor(quotient / 10) * 10;
		const units = quotient - tens;
		if (units > 0) {
			return `${formatNumber(dividend)} ÷ ${formatNumber(divisor)} = (${formatNumber(divisor * tens)} + ${formatNumber(divisor * units)}) ÷ ${formatNumber(divisor)} = ${formatNumber(tens)} + ${formatNumber(units)} = ${formatNumber(quotient)}.`;
		}
	}
	return `Pergunte: ${formatNumber(divisor)} × quanto resulta em ${formatNumber(dividend)}? Como ${formatNumber(divisor)} × ${formatNumber(quotient)} = ${formatNumber(dividend)}, o quociente é ${formatNumber(quotient)}.`;
}

function remainderDistractors(
	quotient: number,
	remainder: number,
	divisor: number,
): AnswerValue[] {
	const result: [number, number][] = [];
	const add = (candidateQuotient: number, candidateRemainder: number) => {
		if (candidateQuotient < 0 || candidateRemainder < 0) {
			return;
		}
		if (candidateRemainder >= divisor) {
			return;
		}
		if (candidateQuotient === quotient && candidateRemainder === remainder) {
			return;
		}
		const duplicated = result.some(
			([existingQuotient, existingRemainder]) =>
				existingQuotient === candidateQuotient &&
				existingRemainder === candidateRemainder,
		);
		if (duplicated) {
			return;
		}
		result.push([candidateQuotient, candidateRemainder]);
	};

	const candidates: [number, number][] = [
		[quotient + 1, remainder],
		[quotient, remainder + 1],
		[quotient - 1, remainder],
		[quotient + 1, remainder + 1],
	];
	for (const [candidateQuotient, candidateRemainder] of candidates) {
		add(candidateQuotient, candidateRemainder);
		if (result.length === 3) {
			return result;
		}
	}

	for (let delta = 1; result.length < 3 && delta <= 10; delta++) {
		add(quotient + delta, remainder);
		add(quotient - delta, remainder);
		add(quotient, remainder + delta);
		add(quotient, remainder - delta);
	}

	return result;
}

export const divisionGenerator: Generator = {
	id: "GER-ARI-004",
	skillId: "ari.divisao",
	name: "Divisão",
	generate(level, options) {
		return runGeneration("GER-ARI-004", level, options, buildDivision);
	},
};
