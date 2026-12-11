import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { LEVEL_INDEX, type Level } from "../levels";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import {
	compareRationals,
	formatRationalComparisonValue,
	generateRepresentedValue,
	type RepresentationConstraints,
	type RepresentationFormat,
	type RepresentedValue,
	rationalMagnitude,
	representRationalInFormat,
} from "./magnitude-shared";

type ComparisonSymbol = "<" | ">" | "=";

interface Profile {
	formats: readonly RepresentationFormat[];
	equalChance: number;
	maxDifference: number | null;
	constraints: RepresentationConstraints;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		formats: ["decimal", "fracao", "porcentagem"],
		equalChance: 0.25,
		maxDifference: null,
		constraints: {
			denominators: [2, 4, 5, 10],
			minDenominator: 2,
			maxDenominator: 10,
			minDecimalScale: 1,
			maxDecimalScale: 1,
			percentStep: 10,
			minPercent: 10,
			maxPercent: 90,
			maxPercentScale: 0,
			allowGreaterThanOne: false,
		},
	},
	basico: {
		formats: ["inteiro", "decimal", "fracao", "porcentagem"],
		equalChance: 0.25,
		maxDifference: null,
		constraints: {
			denominators: [2, 4, 5, 8, 10, 20],
			minDenominator: 2,
			maxDenominator: 20,
			minDecimalScale: 1,
			maxDecimalScale: 2,
			percentStep: 5,
			minPercent: 5,
			maxPercent: 100,
			maxPercentScale: 0,
			allowGreaterThanOne: false,
		},
	},
	intermediario: {
		formats: ["inteiro", "decimal", "fracao", "porcentagem"],
		equalChance: 0.3,
		maxDifference: 0.3,
		constraints: {
			denominators: null,
			minDenominator: 2,
			maxDenominator: 20,
			minDecimalScale: 1,
			maxDecimalScale: 2,
			percentStep: 1,
			minPercent: 1,
			maxPercent: 150,
			maxPercentScale: 0,
			allowGreaterThanOne: true,
		},
	},
	avancado: {
		formats: ["decimal", "fracao", "porcentagem"],
		equalChance: 0.3,
		maxDifference: 0.15,
		constraints: {
			denominators: null,
			minDenominator: 3,
			maxDenominator: 25,
			minDecimalScale: 2,
			maxDecimalScale: 3,
			percentStep: null,
			minPercent: 1,
			maxPercent: 180,
			maxPercentScale: 1,
			allowGreaterThanOne: true,
		},
	},
	superior: {
		formats: ["decimal", "fracao", "porcentagem"],
		equalChance: 0.3,
		maxDifference: 0.08,
		constraints: {
			denominators: null,
			minDenominator: 3,
			maxDenominator: 50,
			minDecimalScale: 2,
			maxDecimalScale: 3,
			percentStep: null,
			minPercent: 1,
			maxPercent: 200,
			maxPercentScale: 2,
			allowGreaterThanOne: true,
		},
	},
};

function dimensionsFor(
	level: Level,
	left: RepresentedValue,
	right: RepresentedValue,
	relation: ComparisonSymbol,
): DifficultyDimensions {
	const maxMag = Math.max(
		rationalMagnitude(left.rational),
		rationalMagnitude(right.rational),
	);
	return {
		magnitude: magnitudeScore(maxMag),
		estrutura: clampDimension(relation === "=" ? 4 : 3),
		etapas: clampDimension(
			left.format === "fracao" || right.format === "fracao" ? 3 : 2,
		),
		reagrupamento: clampDimension(
			left.rational.denominator > 10 || right.rational.denominator > 10 ? 3 : 2,
		),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(relation === "=" ? 4 : 3),
		dependencias: 3,
	};
}

function buildOrderRelation(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const leftFormat = rng.pick(profile.formats);
	const rightCandidates = profile.formats.filter((f) => f !== leftFormat);
	const rightFormat = rng.pick(rightCandidates);

	const wantEqual = rng.chance(profile.equalChance);
	let left: RepresentedValue | null = null;
	let right: RepresentedValue | null = null;

	if (wantEqual) {
		for (let attempt = 0; attempt < 40; attempt++) {
			const candidate = generateRepresentedValue(
				rng,
				leftFormat,
				profile.constraints,
			);
			if (candidate === null) {
				continue;
			}
			const converted = representRationalInFormat(
				candidate.rational,
				rightFormat,
				profile.constraints,
			);
			if (converted !== null) {
				left = candidate;
				right = converted;
				break;
			}
		}
	} else {
		for (let attempt = 0; attempt < 50; attempt++) {
			const first = generateRepresentedValue(
				rng,
				leftFormat,
				profile.constraints,
			);
			const second = generateRepresentedValue(
				rng,
				rightFormat,
				profile.constraints,
			);
			if (first === null || second === null) {
				continue;
			}
			if (compareRationals(first.rational, second.rational) === 0) {
				continue;
			}
			if (profile.maxDifference !== null) {
				const diff = Math.abs(
					first.rational.numerator / first.rational.denominator -
						second.rational.numerator / second.rational.denominator,
				);
				if (diff > profile.maxDifference) {
					continue;
				}
			}
			left = first;
			right = second;
			break;
		}
	}

	if (left === null || right === null) {
		return null;
	}

	const cmp = compareRationals(left.rational, right.rational);
	const relation: ComparisonSymbol = cmp === 0 ? "=" : cmp < 0 ? "<" : ">";
	const distractors = (["<", ">", "="] as const).filter(
		(sym) => sym !== relation,
	);

	const commonValue = formatRationalComparisonValue(left.rational);
	const explanation =
		relation === "="
			? `Convertendo as representações, vemos que ${left.display} e ${right.display} representam o mesmo valor (${commonValue}). Portanto, ${left.display} = ${right.display}.`
			: `Comparando ${left.display} (${formatRationalComparisonValue(left.rational)}) e ${right.display} (${formatRationalComparisonValue(right.rational)}), observamos que ${left.display} ${relation} ${right.display}.`;

	return makeExercise({
		generatorId: "GER-CMP-002",
		skillId: "rel.comparacao-de-grandezas",
		level,
		parameters: {
			esquerda: left.display,
			direita: right.display,
			formato_esquerda: left.format,
			formato_direita: right.format,
			relacao: relation,
			diferenca_maxima: profile.maxDifference,
		},
		dimensions: dimensionsFor(level, left, right, relation),
		statement: `Qual símbolo completa corretamente a comparação: ${left.display} [?] ${right.display}?`,
		answerType: "comparison_symbol",
		expectedAnswer: relation,
		acceptedAnswers: [],
		distractors: [...distractors],
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `cmp:ordem:${left.display}:${right.display}`,
	});
}

export const magnitudeOrderRelationGenerator: Generator = {
	id: "GER-CMP-002",
	skillId: "rel.comparacao-de-grandezas",
	name: "Relação de ordem entre duas representações",
	generate(level, options) {
		return runGeneration("GER-CMP-002", level, options, buildOrderRelation);
	},
};
