import {
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	trimDecimal,
} from "../decimals";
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
import { decimalDistractors } from "./decimal-shared";
import {
	computePercentageOfQuantity,
	formatPercentage,
	percentageDistractors,
	randomIntegerPercentage,
	randomScaledPercentage,
} from "./percentage-shared";

type PercentChangeType = "aumento" | "desconto" | "taxa_variacao";

interface Profile {
	types: readonly PercentChangeType[];
	minInitial: number;
	maxInitial: number;
	initialStep: number;
	percentStep: number | null;
	maxPercentScale: number;
	maxResultScale: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["aumento", "desconto"],
		minInitial: 20,
		maxInitial: 200,
		initialStep: 10,
		percentStep: 10,
		maxPercentScale: 0,
		maxResultScale: 0,
	},
	basico: {
		types: ["aumento", "desconto"],
		minInitial: 20,
		maxInitial: 500,
		initialStep: 10,
		percentStep: 5,
		maxPercentScale: 0,
		maxResultScale: 1,
	},
	intermediario: {
		types: ["aumento", "desconto", "taxa_variacao"],
		minInitial: 20,
		maxInitial: 1000,
		initialStep: 5,
		percentStep: 5,
		maxPercentScale: 0,
		maxResultScale: 2,
	},
	avancado: {
		types: ["aumento", "desconto", "taxa_variacao"],
		minInitial: 40,
		maxInitial: 2000,
		initialStep: 2,
		percentStep: null,
		maxPercentScale: 1,
		maxResultScale: 2,
	},
	superior: {
		types: ["aumento", "desconto", "taxa_variacao"],
		minInitial: 50,
		maxInitial: 5000,
		initialStep: 1,
		percentStep: null,
		maxPercentScale: 1,
		maxResultScale: 2,
	},
};

function dimensionsFor(
	level: Level,
	type: PercentChangeType,
	maxVal: number,
	scale: number,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(type === "taxa_variacao" ? 4 : 3),
		etapas: 3,
		reagrupamento: clampDimension(scale > 0 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(type === "taxa_variacao" ? 4 : 3),
		dependencias: 3,
	};
}

function buildPercentChange(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);

	const minS = Math.ceil(profile.minInitial / profile.initialStep);
	const maxS = Math.floor(profile.maxInitial / profile.initialStep);
	const initial = rng.int(minS, maxS) * profile.initialStep;

	const percent =
		profile.percentStep !== null
			? randomIntegerPercentage(
					rng,
					profile.percentStep,
					60,
					profile.percentStep,
				)
			: randomScaledPercentage(rng, profile.maxPercentScale, false);
	if (decimalNumber(percent) > 80) {
		return null;
	}

	const delta = computePercentageOfQuantity(
		percent,
		initial,
		profile.maxResultScale,
	);
	if (delta === null) {
		return null;
	}

	if (type === "taxa_variacao") {
		const isIncrease = rng.chance(0.5);
		const finalUnits = isIncrease
			? initial * pow10(delta.scale) + delta.units
			: initial * pow10(delta.scale) - delta.units;
		if (finalUnits <= 0) {
			return null;
		}
		const finalDec = trimDecimal({ units: finalUnits, scale: delta.scale });
		const candidates: ScaledDecimal[] = [
			delta,
			{
				units: Math.min(99, percent.units + pow10(percent.scale)),
				scale: percent.scale,
			},
			{
				units: Math.max(1, percent.units - pow10(percent.scale)),
				scale: percent.scale,
			},
			{
				units: Math.min(99, percent.units * 2),
				scale: percent.scale,
			},
		];

		return makeExercise({
			generatorId: "GER-PEN-003",
			skillId: "pen.variacao-percentual",
			level,
			parameters: {
				tipo: "taxa_variacao",
				direcao: isIncrease ? "aumento" : "desconto",
				valor_inicial: initial,
				valor_final: decimalNumber(finalDec),
				percentual: decimalNumber(percent),
			},
			dimensions: dimensionsFor(level, type, initial, percent.scale),
			statement: `Um valor passou de ${formatNumber(initial)} para ${formatDecimal(finalDec)}. Qual foi a taxa percentual de ${isIncrease ? "aumento" : "desconto"}?`,
			answerType: "percentage",
			expectedAnswer: decimalNumber(percent),
			acceptedAnswers: [],
			distractors: percentageDistractors(
				percent,
				candidates,
				rng,
				profile.maxPercentScale,
			),
			explanation: `A variação absoluta foi de ${formatDecimal(delta)} sobre o valor inicial ${formatNumber(initial)}. Dividindo ${formatDecimal(delta)} ÷ ${formatNumber(initial)} × 100, obtemos ${formatPercentage(percent)}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `pen:var:taxa:${isIncrease}:${initial}:${decimalNumber(percent)}`,
		});
	}

	const isIncrease = type === "aumento";
	const finalUnits = isIncrease
		? initial * pow10(delta.scale) + delta.units
		: initial * pow10(delta.scale) - delta.units;
	if (finalUnits <= 0) {
		return null;
	}
	const finalDec = trimDecimal({ units: finalUnits, scale: delta.scale });
	const oppositeUnits = isIncrease
		? Math.max(1, initial * pow10(delta.scale) - delta.units)
		: initial * pow10(delta.scale) + delta.units;

	const candidates: ScaledDecimal[] = [
		delta,
		trimDecimal({ units: oppositeUnits, scale: delta.scale }),
		{ units: finalDec.units + pow10(finalDec.scale), scale: finalDec.scale },
		{
			units: Math.max(1, finalDec.units - pow10(finalDec.scale)),
			scale: finalDec.scale,
		},
	];

	return makeExercise({
		generatorId: "GER-PEN-003",
		skillId: "pen.variacao-percentual",
		level,
		parameters: {
			tipo: type,
			valor_inicial: initial,
			percentual: decimalNumber(percent),
			valor_final: decimalNumber(finalDec),
		},
		dimensions: dimensionsFor(level, type, initial, finalDec.scale),
		statement: `Um produto de R$ ${formatNumber(initial)} recebeu um ${isIncrease ? "aumento" : "desconto"} de ${formatPercentage(percent)}. Qual é o novo valor?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(finalDec),
		acceptedAnswers: [],
		distractors: decimalDistractors(finalDec, candidates, rng),
		explanation: `${formatPercentage(percent)} de ${formatNumber(initial)} é ${formatDecimal(delta)}. ${isIncrease ? "Somando" : "Subtraindo"} esse valor: ${formatNumber(initial)} ${isIncrease ? "+" : "−"} ${formatDecimal(delta)} = ${formatDecimal(finalDec)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `pen:var:${type}:${initial}:${decimalNumber(percent)}`,
	});
}

export const quantitativePercentChangeGenerator: Generator = {
	id: "GER-PEN-003",
	skillId: "pen.variacao-percentual",
	name: "Variação percentual",
	generate(level, options) {
		return runGeneration("GER-PEN-003", level, options, buildPercentChange);
	},
};
