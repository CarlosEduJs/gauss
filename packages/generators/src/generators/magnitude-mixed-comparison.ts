import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { LEVEL_INDEX, type Level } from "../levels";
import type { Rng } from "../rng";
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
	rationalKey,
	rationalMagnitude,
} from "./magnitude-shared";

type ComparisonTarget = "maior" | "menor";

interface Profile {
	formats: readonly RepresentationFormat[];
	minDistinctFormats: number;
	constraints: RepresentationConstraints;
	maxSpread: number | null;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		formats: ["inteiro", "decimal", "fracao", "porcentagem"],
		minDistinctFormats: 2,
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
		maxSpread: null,
	},
	basico: {
		formats: ["decimal", "fracao", "porcentagem"],
		minDistinctFormats: 2,
		constraints: {
			denominators: [2, 4, 5, 8, 10, 20],
			minDenominator: 2,
			maxDenominator: 20,
			minDecimalScale: 1,
			maxDecimalScale: 2,
			percentStep: 5,
			minPercent: 5,
			maxPercent: 95,
			maxPercentScale: 0,
			allowGreaterThanOne: false,
		},
		maxSpread: null,
	},
	intermediario: {
		formats: ["inteiro", "decimal", "fracao", "porcentagem"],
		minDistinctFormats: 3,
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
		maxSpread: 0.8,
	},
	avancado: {
		formats: ["decimal", "fracao", "porcentagem"],
		minDistinctFormats: 3,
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
		maxSpread: 0.25,
	},
	superior: {
		formats: ["decimal", "fracao", "porcentagem"],
		minDistinctFormats: 3,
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
		maxSpread: 0.12,
	},
};

function pickFormats(
	rng: Rng,
	available: readonly RepresentationFormat[],
	minDistinct: number,
): RepresentationFormat[] {
	const chosen = rng.shuffle(available).slice(0, minDistinct);
	while (chosen.length < 4) {
		chosen.push(rng.pick(available));
	}
	return rng.shuffle(chosen);
}

function withinSpread(
	values: readonly RepresentedValue[],
	maxSpread: number | null,
): boolean {
	if (maxSpread === null) {
		return true;
	}
	const sorted = [...values].sort((a, b) =>
		compareRationals(a.rational, b.rational),
	);
	const min = sorted[0];
	const max = sorted[sorted.length - 1];
	if (min === undefined || max === undefined) {
		return false;
	}
	const diffNum =
		max.rational.numerator * min.rational.denominator -
		min.rational.numerator * max.rational.denominator;
	const diffDen = max.rational.denominator * min.rational.denominator;
	return diffNum * 1000 <= Math.round(maxSpread * 1000) * diffDen;
}

function dimensionsFor(
	level: Level,
	values: readonly RepresentedValue[],
	maxSpread: number | null,
): DifficultyDimensions {
	const distinctFormats = new Set(values.map((v) => v.format)).size;
	const maxMag = Math.max(...values.map((v) => rationalMagnitude(v.rational)));
	const hasNonDecimalFraction = values.some(
		(v) => v.format === "fracao" && v.rational.denominator % 7 === 0,
	);
	return {
		magnitude: magnitudeScore(maxMag),
		estrutura: clampDimension(distinctFormats + (maxSpread !== null ? 1 : 0)),
		etapas: clampDimension(distinctFormats >= 3 ? 3 : 2),
		reagrupamento: clampDimension(
			hasNonDecimalFraction || (maxSpread !== null && maxSpread <= 0.25)
				? 4
				: 2,
		),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(distinctFormats >= 3 ? 4 : 3),
		dependencias: clampDimension(distinctFormats >= 3 ? 4 : 3),
	};
}

function buildMixedComparison(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const formats = pickFormats(rng, profile.formats, profile.minDistinctFormats);

	const candidates: RepresentedValue[] = [];
	const seenRationals = new Set<string>();
	const anchor =
		profile.maxSpread !== null && profile.maxSpread <= 0.25
			? rng.int(20, profile.constraints.allowGreaterThanOne ? 130 : 85) / 100
			: null;

	for (let attempt = 0; attempt < 120 && candidates.length < 4; attempt++) {
		const format = formats[candidates.length];
		if (format === undefined) {
			break;
		}
		const generated = generateRepresentedValue(
			rng,
			format,
			profile.constraints,
		);
		if (generated === null) {
			continue;
		}
		if (anchor !== null && profile.maxSpread !== null) {
			const val = generated.rational.numerator / generated.rational.denominator;
			if (Math.abs(val - anchor) > profile.maxSpread / 2) {
				continue;
			}
		}
		const key = rationalKey(generated.rational);
		if (seenRationals.has(key)) {
			continue;
		}
		seenRationals.add(key);
		candidates.push(generated);
	}

	if (candidates.length !== 4 || !withinSpread(candidates, profile.maxSpread)) {
		return null;
	}
	if (
		new Set(candidates.map((c) => c.format)).size < profile.minDistinctFormats
	) {
		return null;
	}

	const sorted = [...candidates].sort((a, b) =>
		compareRationals(a.rational, b.rational),
	);
	const min = sorted[0];
	const max = sorted[sorted.length - 1];
	if (
		min === undefined ||
		max === undefined ||
		compareRationals(min.rational, max.rational) === 0
	) {
		return null;
	}

	const target: ComparisonTarget = rng.chance(0.5) ? "maior" : "menor";
	const winner = target === "maior" ? max : min;
	const displayed = rng.shuffle(candidates);
	const distractors = displayed
		.filter((item) => item.display !== winner.display)
		.map((item) => item.display);
	if (distractors.length !== 3) {
		return null;
	}

	const summaryParts = displayed.map(
		(item) =>
			`${item.display} = ${formatRationalComparisonValue(item.rational)}`,
	);

	return makeExercise({
		generatorId: "GER-CMP-001",
		skillId: "rel.comparacao-de-grandezas",
		level,
		parameters: {
			alvo: target,
			formatos: displayed.map((item) => item.format),
			candidatos: displayed.map((item) => item.display),
			valores_racionais: displayed.map((item) => ({
				numerador: item.rational.numerator,
				denominador: item.rational.denominator,
			})),
			resposta: winner.display,
			max_denominador: profile.constraints.maxDenominator,
			max_casas_decimais: profile.constraints.maxDecimalScale,
			permite_maior_que_um: profile.constraints.allowGreaterThanOne,
		},
		dimensions: dimensionsFor(level, displayed, profile.maxSpread),
		statement: `Qual é o ${target} valor: ${displayed.map((item) => item.display).join(", ")}?`,
		answerType: "representation",
		expectedAnswer: winner.display,
		acceptedAnswers: [],
		distractors,
		explanation: `Convertendo para uma mesma base (decimal ou percentual): ${summaryParts.join(", ")}. O maior valor é ${max.display} e o menor é ${min.display}. Como o alvo é ${target}, a resposta é ${winner.display}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `cmp:mista:${target}:${sorted.map((item) => item.display).join("|")}`,
	});
}

export const magnitudeMixedComparisonGenerator: Generator = {
	id: "GER-CMP-001",
	skillId: "rel.comparacao-de-grandezas",
	name: "Comparação entre representações mistas",
	generate(level, options) {
		return runGeneration("GER-CMP-001", level, options, buildMixedComparison);
	},
};
