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
	generateRepresentedValue,
	type RepresentationConstraints,
	type RepresentationFormat,
	type RepresentedValue,
	rationalKey,
	rationalMagnitude,
	representRationalInFormat,
} from "./magnitude-shared";

interface Profile {
	formats: readonly RepresentationFormat[];
	constraints: RepresentationConstraints;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		formats: ["decimal", "fracao", "porcentagem"],
		constraints: {
			denominators: [2, 4, 5, 10],
			minDenominator: 2,
			maxDenominator: 10,
			minDecimalScale: 1,
			maxDecimalScale: 2,
			percentStep: 10,
			minPercent: 10,
			maxPercent: 90,
			maxPercentScale: 0,
			allowGreaterThanOne: false,
		},
	},
	basico: {
		formats: ["decimal", "fracao", "porcentagem"],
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
	},
	intermediario: {
		formats: ["decimal", "fracao", "porcentagem"],
		constraints: {
			denominators: null,
			minDenominator: 2,
			maxDenominator: 25,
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
		constraints: {
			denominators: null,
			minDenominator: 4,
			maxDenominator: 40,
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
		constraints: {
			denominators: null,
			minDenominator: 4,
			maxDenominator: 80,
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
	reference: RepresentedValue,
	answer: RepresentedValue,
): DifficultyDimensions {
	const maxMag = Math.max(
		rationalMagnitude(reference.rational),
		rationalMagnitude(answer.rational),
	);
	return {
		magnitude: magnitudeScore(maxMag),
		estrutura: clampDimension(
			reference.format === "fracao" || answer.format === "fracao" ? 4 : 3,
		),
		etapas: 3,
		reagrupamento: clampDimension(reference.rational.denominator > 10 ? 4 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(level === "inicial" ? 2 : 4),
		dependencias: 3,
	};
}

function buildEquivalence(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const refFormat = rng.pick(profile.formats);
	const ansFormat = rng.pick(profile.formats.filter((f) => f !== refFormat));

	let reference: RepresentedValue | null = null;
	let answer: RepresentedValue | null = null;

	for (let attempt = 0; attempt < 50; attempt++) {
		const candidate = generateRepresentedValue(
			rng,
			refFormat,
			profile.constraints,
		);
		if (candidate === null) {
			continue;
		}
		const converted = representRationalInFormat(
			candidate.rational,
			ansFormat,
			profile.constraints,
		);
		if (converted !== null) {
			reference = candidate;
			answer = converted;
			break;
		}
	}

	if (reference === null || answer === null) {
		return null;
	}

	const distractorValues: RepresentedValue[] = [];
	const seenRationals = new Set<string>([rationalKey(reference.rational)]);
	const seenDisplays = new Set<string>([reference.display, answer.display]);

	// Try nearby rational perturbations first
	const nearbyFractions = [
		{
			numerator: reference.rational.denominator,
			denominator: reference.rational.numerator,
		},
		{
			numerator: reference.rational.numerator + 1,
			denominator: reference.rational.denominator,
		},
		{
			numerator: Math.max(1, reference.rational.numerator - 1),
			denominator: reference.rational.denominator,
		},
		{
			numerator: reference.rational.numerator,
			denominator: reference.rational.denominator + 1,
		},
		{
			numerator: reference.rational.numerator,
			denominator: Math.max(2, reference.rational.denominator - 1),
		},
	];

	for (const frac of rng.shuffle(nearbyFractions)) {
		if (distractorValues.length >= 3) {
			break;
		}
		const fmt = rng.pick(profile.formats);
		const rep = representRationalInFormat(frac, fmt, profile.constraints);
		if (rep === null) {
			continue;
		}
		const key = rationalKey(rep.rational);
		if (
			seenRationals.has(key) ||
			seenDisplays.has(rep.display) ||
			compareRationals(rep.rational, reference.rational) === 0
		) {
			continue;
		}
		seenRationals.add(key);
		seenDisplays.add(rep.display);
		distractorValues.push(rep);
	}

	for (
		let attempt = 0;
		attempt < 60 && distractorValues.length < 3;
		attempt++
	) {
		const fmt = rng.pick(profile.formats);
		const rep = generateRepresentedValue(rng, fmt, profile.constraints);
		if (rep === null) {
			continue;
		}
		const key = rationalKey(rep.rational);
		if (
			seenRationals.has(key) ||
			seenDisplays.has(rep.display) ||
			compareRationals(rep.rational, reference.rational) === 0
		) {
			continue;
		}
		seenRationals.add(key);
		seenDisplays.add(rep.display);
		distractorValues.push(rep);
	}

	if (distractorValues.length !== 3) {
		return null;
	}

	const distractors = distractorValues.map((item) => item.display);
	const allOptions = rng.shuffle([answer.display, ...distractors]);

	return makeExercise({
		generatorId: "GER-CMP-003",
		skillId: "rel.comparacao-de-grandezas",
		level,
		parameters: {
			referencia: reference.display,
			formato_referencia: reference.format,
			formato_correta: answer.format,
			candidatos: allOptions,
			resposta: answer.display,
			valor_racional: {
				numerador: reference.rational.numerator,
				denominador: reference.rational.denominator,
			},
		},
		dimensions: dimensionsFor(level, reference, answer),
		statement: `Qual opção representa exatamente o mesmo valor que ${reference.display}: ${allOptions.join(", ")}?`,
		answerType: "representation",
		expectedAnswer: answer.display,
		acceptedAnswers: [],
		distractors,
		explanation: `O valor ${reference.display} corresponde à fração irredutível ${reference.rational.numerator}/${reference.rational.denominator}. Entre as opções, apenas ${answer.display} representa exatamente esse mesmo valor.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `cmp:equiv:${reference.display}:${answer.display}`,
	});
}

export const magnitudeEquivalenceGenerator: Generator = {
	id: "GER-CMP-003",
	skillId: "rel.comparacao-de-grandezas",
	name: "Equivalência entre representações distintas",
	generate(level, options) {
		return runGeneration("GER-CMP-003", level, options, buildEquivalence);
	},
};
