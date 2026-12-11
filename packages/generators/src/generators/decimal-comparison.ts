import {
	compareDecimals,
	decimalHasInternalZero,
	decimalNumber,
	decimalsEqual,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	trimDecimal,
} from "../decimals";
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
import { randomDecimal } from "./decimal-shared";

type ComparisonTarget = "maior" | "menor";
type ComparisonCriterion =
	| "parte_inteira"
	| "decimos"
	| "centesimos"
	| "casas_diferentes"
	| "zeros_internos";

interface Profile {
	minInteger: number;
	maxInteger: number;
	minScale: number;
	maxScale: number;
	criteria: readonly ComparisonCriterion[];
	closeValues: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minInteger: 0,
		maxInteger: 9,
		minScale: 1,
		maxScale: 1,
		criteria: ["parte_inteira", "decimos"],
		closeValues: false,
	},
	basico: {
		minInteger: 0,
		maxInteger: 99,
		minScale: 1,
		maxScale: 2,
		criteria: ["decimos", "centesimos"],
		closeValues: false,
	},
	intermediario: {
		minInteger: 0,
		maxInteger: 999,
		minScale: 2,
		maxScale: 3,
		criteria: ["casas_diferentes", "zeros_internos"],
		closeValues: false,
	},
	avancado: {
		minInteger: 0,
		maxInteger: 9999,
		minScale: 2,
		maxScale: 3,
		criteria: [
			"parte_inteira",
			"decimos",
			"centesimos",
			"casas_diferentes",
			"zeros_internos",
		],
		closeValues: false,
	},
	superior: {
		minInteger: 0,
		maxInteger: 99999,
		minScale: 3,
		maxScale: 4,
		criteria: [
			"parte_inteira",
			"decimos",
			"centesimos",
			"casas_diferentes",
			"zeros_internos",
		],
		closeValues: true,
	},
};

function decimalKey(decimal: ScaledDecimal): string {
	const normalized = trimDecimal(decimal);
	return `${normalized.units}:${normalized.scale}`;
}

function uniqueDecimals(values: readonly ScaledDecimal[]): ScaledDecimal[] {
	const seen = new Set<string>();
	const result: ScaledDecimal[] = [];
	for (const value of values) {
		const key = decimalKey(value);
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		result.push(trimDecimal(value));
	}
	return result;
}

function buildFromDigits(
	integer: number,
	digits: readonly number[],
): ScaledDecimal {
	const decimalUnits = digits.reduce(
		(total, digit, index) => total + digit * pow10(digits.length - index - 1),
		0,
	);
	return trimDecimal({
		units: integer * pow10(digits.length) + decimalUnits,
		scale: digits.length,
	});
}

function buildByIntegerPart(
	rng: Rng,
	profile: Profile,
): ScaledDecimal[] | null {
	if (profile.maxInteger - profile.minInteger + 1 < 4) {
		return null;
	}
	const integers: number[] = [];
	if (profile.closeValues) {
		const base = rng.int(profile.minInteger, profile.maxInteger - 3);
		integers.push(base, base + 1, base + 2, base + 3);
	} else {
		const selected = new Set<number>();
		while (selected.size < 4) {
			selected.add(rng.int(profile.minInteger, profile.maxInteger));
		}
		integers.push(...selected);
	}
	return uniqueDecimals(
		integers.map((integer) =>
			randomDecimal(
				rng,
				integer,
				integer,
				profile.minScale,
				profile.maxScale,
				"allow",
			),
		),
	);
}

function buildByPosition(
	rng: Rng,
	profile: Profile,
	position: "decimos" | "centesimos",
): ScaledDecimal[] | null {
	const integer = rng.int(profile.minInteger, profile.maxInteger);
	const scale = rng.int(
		position === "centesimos"
			? Math.max(2, profile.minScale)
			: profile.minScale,
		profile.maxScale,
	);
	if (position === "centesimos" && scale < 2) {
		return null;
	}
	const varying = rng
		.shuffle(Array.from({ length: 9 }, (_, index) => index + 1))
		.slice(0, 4);
	if (varying.length !== 4) {
		return null;
	}
	const fixedTenths = position === "centesimos" ? rng.int(0, 9) : undefined;
	const values = varying.map((digit) => {
		const digits = Array.from({ length: scale }, () => rng.int(0, 9));
		if (position === "decimos") {
			digits[0] = digit;
		} else {
			digits[0] = fixedTenths as number;
			digits[1] = digit;
		}
		if (digits[scale - 1] === 0) {
			digits[scale - 1] = rng.int(1, 9);
		}
		return buildFromDigits(integer, digits);
	});
	return uniqueDecimals(values);
}

function buildRandomSet(
	rng: Rng,
	profile: Profile,
	requireDifferentScales: boolean,
): ScaledDecimal[] | null {
	const sharedInteger = profile.closeValues
		? rng.int(profile.minInteger, profile.maxInteger)
		: null;
	for (let attempt = 0; attempt < 100; attempt++) {
		const values = Array.from({ length: 4 }, () =>
			randomDecimal(
				rng,
				sharedInteger ?? profile.minInteger,
				sharedInteger ?? profile.maxInteger,
				profile.minScale,
				profile.maxScale,
				"allow",
			),
		);
		const unique = uniqueDecimals(values);
		if (unique.length !== 4) {
			continue;
		}
		if (
			requireDifferentScales &&
			new Set(unique.map((value) => value.scale)).size < 2
		) {
			continue;
		}
		return unique;
	}
	return null;
}

function buildInternalZeroSet(
	rng: Rng,
	profile: Profile,
): ScaledDecimal[] | null {
	const sharedInteger = profile.closeValues
		? rng.int(profile.minInteger, profile.maxInteger)
		: null;
	for (let attempt = 0; attempt < 100; attempt++) {
		const values = Array.from({ length: 4 }, () =>
			randomDecimal(
				rng,
				sharedInteger ?? profile.minInteger,
				sharedInteger ?? profile.maxInteger,
				profile.minScale,
				profile.maxScale,
				"internal",
			),
		);
		const unique = uniqueDecimals(values);
		if (unique.length !== 4) {
			continue;
		}
		if (!unique.some((value) => decimalHasInternalZero(value))) {
			continue;
		}
		return unique;
	}
	return null;
}

function buildCandidates(
	rng: Rng,
	profile: Profile,
	criterion: ComparisonCriterion,
): ScaledDecimal[] | null {
	switch (criterion) {
		case "parte_inteira":
			return buildByIntegerPart(rng, profile);
		case "decimos":
			return buildByPosition(rng, profile, "decimos");
		case "centesimos":
			return buildByPosition(rng, profile, "centesimos");
		case "casas_diferentes":
			return buildRandomSet(rng, profile, true);
		case "zeros_internos":
			return buildInternalZeroSet(rng, profile);
	}
}

function dimensionsFor(
	level: Level,
	criterion: ComparisonCriterion,
	values: readonly ScaledDecimal[],
): DifficultyDimensions {
	const maxUnits = Math.max(...values.map((value) => trimDecimal(value).units));
	const structureByCriterion: Record<ComparisonCriterion, number> = {
		parte_inteira: 1,
		decimos: 2,
		centesimos: 3,
		casas_diferentes: 4,
		zeros_internos: 4,
	};
	return {
		magnitude: magnitudeScore(maxUnits),
		estrutura: clampDimension(structureByCriterion[criterion]),
		etapas: clampDimension(criterion === "parte_inteira" ? 1 : 2),
		reagrupamento: 1,
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(
			criterion === "casas_diferentes" || criterion === "zeros_internos"
				? 3
				: 2,
		),
		dependencias: 2,
	};
}

function buildComparison(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const criterion = rng.pick(profile.criteria);
	const candidates = buildCandidates(rng, profile, criterion);
	if (candidates === null || candidates.length !== 4) {
		return null;
	}

	const sorted = [...candidates].sort(compareDecimals);
	const target: ComparisonTarget = rng.chance(0.5) ? "maior" : "menor";
	const answer = target === "maior" ? sorted[sorted.length - 1] : sorted[0];
	const minimum = sorted[0];
	const maximum = sorted[sorted.length - 1];
	if (answer === undefined || minimum === undefined || maximum === undefined) {
		return null;
	}
	if (decimalsEqual(minimum, maximum)) {
		return null;
	}

	const displayed = rng.shuffle(candidates);
	const distractors = displayed
		.filter((candidate) => !decimalsEqual(candidate, answer))
		.map(decimalNumber);
	if (distractors.length !== 3) {
		return null;
	}

	return makeExercise({
		generatorId: "GER-DEC-002",
		skillId: "rel.decimais",
		level,
		parameters: {
			alvo: target,
			criterio: criterion,
			decimais: displayed.map(decimalNumber),
			resposta: decimalNumber(answer),
			max_inteiros: profile.maxInteger,
			min_casas_decimais: profile.minScale,
			max_casas_decimais: profile.maxScale,
		},
		dimensions: dimensionsFor(level, criterion, candidates),
		statement: `Qual é o ${target} decimal: ${displayed.map(formatDecimal).join("; ")}?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(answer),
		acceptedAnswers: [],
		distractors,
		explanation: `Alinhe os decimais pela vírgula e complete com zeros à direita quando necessário. Compare primeiro a parte inteira; se forem iguais, compare os décimos; depois os centésimos; e assim por diante. Nesse conjunto, o maior valor é ${formatDecimal(maximum)} e o menor é ${formatDecimal(minimum)}. Como o alvo é ${target}, a resposta é ${formatDecimal(answer)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decimal:comparacao:${criterion}:${target}:${[...candidates].sort(compareDecimals).map(formatDecimal).join(",")}`,
	});
}

export const decimalComparisonGenerator: Generator = {
	id: "GER-DEC-002",
	skillId: "rel.decimais",
	name: "Comparação de decimais",
	generate(level, options) {
		return runGeneration("GER-DEC-002", level, options, buildComparison);
	},
};
