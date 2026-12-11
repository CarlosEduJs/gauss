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

type SequencePattern =
	| "aditiva"
	| "subtrativa"
	| "multiplicativa"
	| "segunda_ordem"
	| "alternada";

interface Profile {
	patterns: readonly SequencePattern[];
	minLength: number;
	maxLength: number;
	allowInternalGap: boolean;
	minStep: number;
	maxStep: number;
	minFactor: number;
	maxFactor: number;
	minDelta: number;
	maxDelta: number;
	maxTerm: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		patterns: ["aditiva"],
		minLength: 5,
		maxLength: 5,
		allowInternalGap: false,
		minStep: 2,
		maxStep: 10,
		minFactor: 2,
		maxFactor: 2,
		minDelta: 1,
		maxDelta: 2,
		maxTerm: 60,
	},
	basico: {
		patterns: ["aditiva", "subtrativa"],
		minLength: 5,
		maxLength: 5,
		allowInternalGap: true,
		minStep: 2,
		maxStep: 15,
		minFactor: 2,
		maxFactor: 3,
		minDelta: 1,
		maxDelta: 3,
		maxTerm: 150,
	},
	intermediario: {
		patterns: ["aditiva", "subtrativa", "multiplicativa"],
		minLength: 5,
		maxLength: 6,
		allowInternalGap: true,
		minStep: 3,
		maxStep: 25,
		minFactor: 2,
		maxFactor: 4,
		minDelta: 2,
		maxDelta: 4,
		maxTerm: 500,
	},
	avancado: {
		patterns: ["multiplicativa", "segunda_ordem", "alternada"],
		minLength: 6,
		maxLength: 6,
		allowInternalGap: true,
		minStep: 3,
		maxStep: 25,
		minFactor: 2,
		maxFactor: 5,
		minDelta: 1,
		maxDelta: 6,
		maxTerm: 2000,
	},
	superior: {
		patterns: ["segunda_ordem", "alternada", "multiplicativa"],
		minLength: 6,
		maxLength: 6,
		allowInternalGap: true,
		minStep: 4,
		maxStep: 40,
		minFactor: 2,
		maxFactor: 6,
		minDelta: 2,
		maxDelta: 12,
		maxTerm: 10000,
	},
};

function dimensionsFor(
	level: Level,
	pattern: SequencePattern,
	maxVal: number,
	internalGap: boolean,
): DifficultyDimensions {
	const structureByPattern: Record<SequencePattern, number> = {
		aditiva: 1,
		subtrativa: 2,
		multiplicativa: 3,
		segunda_ordem: 4,
		alternada: 5,
	};
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(structureByPattern[pattern]),
		etapas: clampDimension(
			(pattern === "segunda_ordem" || pattern === "alternada" ? 3 : 2) +
				(internalGap ? 1 : 0),
		),
		reagrupamento: clampDimension(pattern === "multiplicativa" ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(
			pattern === "segunda_ordem" || pattern === "alternada" ? 4 : 2,
		),
		dependencias: clampDimension(pattern === "multiplicativa" ? 3 : 2),
	};
}

export function buildSequence(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const pattern = rng.pick(profile.patterns);
	const length = rng.int(profile.minLength, profile.maxLength);

	let terms: number[] = [];
	let step = 0;
	let ruleDescription = "";
	const extraDistractors: number[] = [];

	if (pattern === "aditiva") {
		step = rng.int(profile.minStep, profile.maxStep);
		const maxStart = profile.maxTerm - step * (length - 1);
		if (maxStart < 1) {
			return null;
		}
		const start = rng.int(1, Math.min(maxStart, 40));
		terms = Array.from({ length }, (_, index) => start + index * step);
		ruleDescription = `a sequência aumenta ${formatNumber(step)} a cada termo`;
	} else if (pattern === "subtrativa") {
		step = rng.int(profile.minStep, profile.maxStep);
		const minStart = 1 + step * (length - 1);
		if (minStart > profile.maxTerm) {
			return null;
		}
		const start = rng.int(minStart, profile.maxTerm);
		terms = Array.from({ length }, (_, index) => start - index * step);
		ruleDescription = `a sequência diminui ${formatNumber(step)} a cada termo`;
	} else if (pattern === "multiplicativa") {
		step = rng.int(profile.minFactor, profile.maxFactor);
		const factorPow = step ** (length - 1);
		const maxStart = Math.floor(profile.maxTerm / factorPow);
		if (maxStart < 1) {
			return null;
		}
		const start = rng.int(1, Math.min(maxStart, 8));
		terms = Array.from({ length }, (_, index) => start * step ** index);
		ruleDescription = `a sequência multiplica cada termo por ${formatNumber(step)}`;
	} else if (pattern === "segunda_ordem") {
		const initialStep = rng.int(2, 10);
		const delta = rng.int(profile.minDelta, profile.maxDelta);
		step = delta;
		const totalIncrease = Array.from(
			{ length: length - 1 },
			(_, index) => initialStep + index * delta,
		).reduce((acc, value) => acc + value, 0);
		const maxStart = profile.maxTerm - totalIncrease;
		if (maxStart < 1) {
			return null;
		}
		const start = rng.int(1, Math.min(maxStart, 30));
		terms = [start];
		for (let index = 0; index < length - 1; index++) {
			const prev = terms[index] as number;
			terms.push(prev + initialStep + index * delta);
		}
		ruleDescription = `as diferenças entre termos consecutivos aumentam de ${formatNumber(delta)} em ${formatNumber(delta)} (começando em +${formatNumber(initialStep)})`;
		const lastDiff = initialStep + (length - 3) * delta;
		extraDistractors.push((terms[length - 2] as number) + lastDiff);
	} else {
		// alternada
		const stepEven = rng.int(profile.minStep, Math.min(profile.maxStep, 20));
		const stepOdd = rng.int(profile.minStep, Math.min(profile.maxStep, 20));
		const dirOdd = rng.chance(0.5) ? 1 : -1;
		step = stepEven;
		const pairs = Math.ceil(length / 2);
		const maxEvenStart = profile.maxTerm - stepEven * (pairs - 1);
		const minOddStart = dirOdd === -1 ? 1 + stepOdd * (pairs - 1) : 1;
		const maxOddStart =
			dirOdd === 1 ? profile.maxTerm - stepOdd * (pairs - 1) : profile.maxTerm;
		if (maxEvenStart < 1 || minOddStart > maxOddStart) {
			return null;
		}
		const startEven = rng.int(1, Math.min(maxEvenStart, 40));
		const startOdd = rng.int(minOddStart, Math.min(maxOddStart, 80));
		if (startEven === startOdd) {
			return null;
		}
		terms = Array.from({ length }, (_, index) => {
			const pos = Math.floor(index / 2);
			return index % 2 === 0
				? startEven + pos * stepEven
				: startOdd + dirOdd * pos * stepOdd;
		});
		const oddLabel =
			dirOdd === 1
				? `aumenta ${formatNumber(stepOdd)}`
				: `diminui ${formatNumber(stepOdd)}`;
		ruleDescription = `a sequência alterna duas regras: aumenta ${formatNumber(stepEven)} nas posições pares e ${oddLabel} nas posições ímpares`;
		extraDistractors.push(startOdd + dirOdd * stepOdd);
	}

	if (terms.some((term) => term < 1 || term > profile.maxTerm)) {
		return null;
	}

	const gapIndex = profile.allowInternalGap
		? rng.pick([length - 2, length - 1])
		: length - 1;
	const result = terms[gapIndex];
	if (result === undefined) {
		return null;
	}

	const displayed = terms
		.map((term, index) => (index === gapIndex ? "?" : formatNumber(term)))
		.join(", ");

	const candidates = [
		result + step,
		result - step,
		result + 1,
		result - 1,
		result + 2,
		result - 2,
		...extraDistractors,
	];

	return makeExercise({
		generatorId: "GER-RAC-001",
		skillId: "rac.sequencias-numericas",
		level,
		parameters: {
			tipo_padrao: pattern,
			termos: terms,
			indice_lacuna: gapIndex,
			termo_inicial: terms[0] as number,
			passo: step,
			resultado: result,
			max_termo: profile.maxTerm,
		},
		dimensions: dimensionsFor(
			level,
			pattern,
			Math.max(...terms),
			gapIndex < length - 1,
		),
		statement: `Qual número completa a sequência: ${displayed}?`,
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
		explanation: `Observando os termos, ${ruleDescription}. Aplicando essa regra na posição ausente, obtemos ${formatNumber(result)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `rac:seq:${pattern}:${terms.join(",")}:${gapIndex}`,
	});
}

export const reasoningSequencesGenerator: Generator = {
	id: "GER-RAC-001",
	skillId: "rac.sequencias-numericas",
	name: "Sequências numéricas",
	generate(level, options) {
		return runGeneration("GER-RAC-001", level, options, buildSequence);
	},
};
