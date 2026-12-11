import {
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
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

type ScaleType = "medida_real" | "medida_desenho";
type RealUnit = "m" | "km";

interface Profile {
	types: readonly ScaleType[];
	scales: readonly number[];
	units: readonly RealUnit[];
	minCm: number;
	maxCm: number;
	maxRealScale: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["medida_real"],
		scales: [100, 200, 500],
		units: ["m"],
		minCm: 2,
		maxCm: 12,
		maxRealScale: 0,
	},
	basico: {
		types: ["medida_real", "medida_desenho"],
		scales: [1000, 10000, 50000],
		units: ["m", "km"],
		minCm: 2,
		maxCm: 15,
		maxRealScale: 0,
	},
	intermediario: {
		types: ["medida_real", "medida_desenho"],
		scales: [25000, 50000, 100000],
		units: ["km"],
		minCm: 2,
		maxCm: 20,
		maxRealScale: 1,
	},
	avancado: {
		types: ["medida_real", "medida_desenho"],
		scales: [25000, 50000, 200000],
		units: ["km"],
		minCm: 3,
		maxCm: 25,
		maxRealScale: 2,
	},
	superior: {
		types: ["medida_real", "medida_desenho"],
		scales: [25000, 50000, 200000, 500000],
		units: ["km"],
		minCm: 3,
		maxCm: 40,
		maxRealScale: 2,
	},
};

function dimensionsFor(
	level: Level,
	type: ScaleType,
	scaleDenom: number,
	unit: RealUnit,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(scaleDenom),
		estrutura: clampDimension(type === "medida_desenho" ? 4 : 3),
		etapas: clampDimension(unit === "km" ? 3 : 2),
		reagrupamento: clampDimension(scaleDenom >= 25000 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: 3,
		dependencias: 3,
	};
}

function buildScale(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	const scale = rng.pick(profile.scales);
	const unit = rng.pick(profile.units);
	const cm = rng.int(profile.minCm, profile.maxCm);

	const divisorCm = unit === "m" ? 100 : 100000;
	const totalCm = cm * scale;
	const scaledRealNum = totalCm * pow10(profile.maxRealScale);
	if (scaledRealNum % divisorCm !== 0) {
		return null;
	}
	const realDec = trimDecimal({
		units: scaledRealNum / divisorCm,
		scale: profile.maxRealScale,
	});
	if (realDec.units <= 0 || realDec.scale > profile.maxRealScale) {
		return null;
	}

	const cmDec: ScaledDecimal = { units: cm, scale: 0 };

	if (type === "medida_real") {
		const candidates: ScaledDecimal[] = [
			shiftDecimal(realDec, 1),
			shiftDecimal(realDec, -1),
			{ units: realDec.units + pow10(realDec.scale), scale: realDec.scale },
			{
				units: Math.max(1, realDec.units - pow10(realDec.scale)),
				scale: realDec.scale,
			},
		];

		return makeExercise({
			generatorId: "GER-PEN-004",
			skillId: "pen.escalas",
			level,
			parameters: {
				tipo: "medida_real",
				escala: scale,
				medida_cm: cm,
				medida_real: decimalNumber(realDec),
				unidade_real: unit,
			},
			dimensions: dimensionsFor(level, type, scale, unit),
			statement: `Em um mapa na escala 1:${formatNumber(scale)}, uma distância mede ${formatNumber(cm)} cm. A quantos ${unit} isso equivale na realidade?`,
			answerType: "decimal",
			expectedAnswer: decimalNumber(realDec),
			acceptedAnswers: [],
			distractors: decimalDistractors(realDec, candidates, rng),
			explanation: `Multiplicando ${formatNumber(cm)} cm por ${formatNumber(scale)}, temos ${formatNumber(totalCm)} cm. Convertendo para ${unit} (dividindo por ${formatNumber(divisorCm)}), obtemos ${formatDecimal(realDec)} ${unit}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `pen:esc:real:${scale}:${cm}:${unit}`,
		});
	}

	const candidates: ScaledDecimal[] = [
		shiftDecimal(cmDec, 1),
		{ units: cm + 1, scale: 0 },
		{ units: Math.max(1, cm - 1), scale: 0 },
		{ units: cm + 2, scale: 0 },
	];

	return makeExercise({
		generatorId: "GER-PEN-004",
		skillId: "pen.escalas",
		level,
		parameters: {
			tipo: "medida_desenho",
			escala: scale,
			medida_cm: cm,
			medida_real: decimalNumber(realDec),
			unidade_real: unit,
		},
		dimensions: dimensionsFor(level, type, scale, unit),
		statement: `Em um mapa na escala 1:${formatNumber(scale)}, uma distância real de ${formatDecimal(realDec)} ${unit} corresponde a quantos cm no mapa?`,
		answerType: "decimal",
		expectedAnswer: cm,
		acceptedAnswers: [],
		distractors: decimalDistractors(cmDec, candidates, rng),
		explanation: `Convertendo ${formatDecimal(realDec)} ${unit} para centímetros, temos ${formatNumber(totalCm)} cm. Dividindo pela escala (${formatNumber(scale)}), obtemos ${formatNumber(cm)} cm.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `pen:esc:des:${scale}:${cm}:${unit}`,
	});
}

export const quantitativeScalesGenerator: Generator = {
	id: "GER-PEN-004",
	skillId: "pen.escalas",
	name: "Escalas",
	generate(level, options) {
		return runGeneration("GER-PEN-004", level, options, buildScale);
	},
};
