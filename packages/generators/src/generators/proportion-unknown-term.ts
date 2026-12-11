import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { gcd } from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { integerDistractorsFromCandidates } from "./fraction-shared";
import { formatRatio, pickCoprimePair } from "./ratio-shared";

type UnknownPosition = "a" | "b" | "c" | "d";

interface Profile {
	positions: readonly UnknownPosition[];
	minBase: number;
	maxBase: number;
	minFactor1: number;
	maxFactor1: number;
	minFactor2: number;
	maxFactor2: number;
	maxTerm: number;
	preferNonMultiple: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		positions: ["c", "d"],
		minBase: 1,
		maxBase: 4,
		minFactor1: 1,
		maxFactor1: 1,
		minFactor2: 2,
		maxFactor2: 5,
		maxTerm: 20,
		preferNonMultiple: false,
	},
	basico: {
		positions: ["b", "c", "d"],
		minBase: 1,
		maxBase: 6,
		minFactor1: 1,
		maxFactor1: 2,
		minFactor2: 2,
		maxFactor2: 8,
		maxTerm: 60,
		preferNonMultiple: false,
	},
	intermediario: {
		positions: ["a", "b", "c", "d"],
		minBase: 2,
		maxBase: 9,
		minFactor1: 1,
		maxFactor1: 4,
		minFactor2: 2,
		maxFactor2: 12,
		maxTerm: 150,
		preferNonMultiple: false,
	},
	avancado: {
		positions: ["a", "b", "c", "d"],
		minBase: 2,
		maxBase: 12,
		minFactor1: 2,
		maxFactor1: 8,
		minFactor2: 3,
		maxFactor2: 15,
		maxTerm: 400,
		preferNonMultiple: true,
	},
	superior: {
		positions: ["a", "b", "c", "d"],
		minBase: 3,
		maxBase: 20,
		minFactor1: 3,
		maxFactor1: 15,
		minFactor2: 4,
		maxFactor2: 25,
		maxTerm: 1000,
		preferNonMultiple: true,
	},
};

function dimensionsFor(
	level: Level,
	maxVal: number,
	position: UnknownPosition,
	directMultiple: boolean,
): DifficultyDimensions {
	const firstRatio = position === "a" || position === "b";
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension((firstRatio ? 3 : 2) + (directMultiple ? 0 : 1)),
		etapas: clampDimension(directMultiple ? 2 : 3),
		reagrupamento: clampDimension(directMultiple ? 2 : 3),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(directMultiple ? 2 : 4),
		dependencias: clampDimension(directMultiple ? 3 : 4),
	};
}

function buildUnknownTerm(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const base = pickCoprimePair(rng, profile.minBase, profile.maxBase);
	if (base === null) {
		return null;
	}

	const maxBaseTerm = Math.max(base.antecedent, base.consequent);
	const maxF1 = Math.min(
		profile.maxFactor1,
		Math.floor(profile.maxTerm / maxBaseTerm),
	);
	const maxF2 = Math.min(
		profile.maxFactor2,
		Math.floor(profile.maxTerm / maxBaseTerm),
	);
	if (maxF1 < profile.minFactor1 || maxF2 < profile.minFactor2) {
		return null;
	}

	const factor1 = rng.int(profile.minFactor1, maxF1);
	const factor2 = rng.int(profile.minFactor2, maxF2);
	if (factor1 === factor2) {
		return null;
	}
	if (
		profile.preferNonMultiple &&
		(factor2 % factor1 === 0 || gcd(factor1, factor2) > 1) &&
		rng.chance(0.75)
	) {
		return null;
	}

	const a = base.antecedent * factor1;
	const b = base.consequent * factor1;
	const c = base.antecedent * factor2;
	const d = base.consequent * factor2;
	const maxVal = Math.max(a, b, c, d);
	if (maxVal > profile.maxTerm) {
		return null;
	}

	const position = rng.pick(profile.positions);
	const values: Record<UnknownPosition, number> = { a, b, c, d };
	const result = values[position];
	const display = (pos: UnknownPosition) =>
		pos === position ? "x" : formatNumber(values[pos]);

	const directMultiple = factor2 % factor1 === 0;
	const targetFactor = position === "a" || position === "b" ? factor1 : factor2;
	const explanation = directMultiple
		? `Na proporção ${formatNumber(a)}:${formatNumber(b)} = ${formatNumber(c)}:${formatNumber(d)}, o fator multiplicativo entre as razões é ${formatNumber(factor2 / factor1)}. Aplicando esse fator ao termo correspondente, obtemos x = ${formatNumber(result)}.`
		: `Simplificando a razão conhecida para ${formatRatio(base)}, multiplicamos pelo fator correspondente (${formatNumber(targetFactor)}) e encontramos x = ${formatNumber(result)} (verificação: ${formatNumber(a)} × ${formatNumber(d)} = ${formatNumber(b)} × ${formatNumber(c)}).`;

	const candidates = [
		a,
		b,
		c,
		d,
		result + 1,
		result - 1,
		position === "d" ? b + (c - a) : result + Math.abs(factor2 - factor1),
		position === "c" ? a + (d - b) : result + base.antecedent,
		position === "d" ? Math.round((a * c) / b) : Math.round((b * d) / a),
	];

	return makeExercise({
		generatorId: "GER-PRO-001",
		skillId: "rel.proporcoes",
		level,
		parameters: {
			a,
			b,
			c,
			d,
			posicao_incognita: position,
			razao_base_a: base.antecedent,
			razao_base_b: base.consequent,
			fator_1: factor1,
			fator_2: factor2,
			resultado: result,
			max_termo: profile.maxTerm,
		},
		dimensions: dimensionsFor(level, maxVal, position, directMultiple),
		statement: `Qual valor de x mantém a proporção ${display("a")}:${display("b")} = ${display("c")}:${display("d")}?`,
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
		structureKey: `pro:incog:${position}:${a}:${b}:${c}:${d}`,
	});
}

export const proportionUnknownTermGenerator: Generator = {
	id: "GER-PRO-001",
	skillId: "rel.proporcoes",
	name: "Termo desconhecido em uma proporção",
	generate(level, options) {
		return runGeneration("GER-PRO-001", level, options, buildUnknownTerm);
	},
};
