import {
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	scaleDecimal,
	shiftDecimal,
	subtractDecimals,
	sumDecimals,
	trimDecimal,
} from "../decimals";
import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { LEVEL_INDEX, type Level } from "../levels";
import { countAdditionRegroups, countSubtractionRegroups } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { decimalDistractors, randomDecimal } from "./decimal-shared";

type OperationType = "adicao" | "subtracao";

interface Profile {
	minOperands: number;
	maxOperands: number;
	minInteger: number;
	maxInteger: number;
	minScale: number;
	maxScale: number;
	maxResult: number;
	maxRegroups: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minOperands: 2,
		maxOperands: 2,
		minInteger: 0,
		maxInteger: 9,
		minScale: 1,
		maxScale: 1,
		maxResult: 20,
		maxRegroups: 1,
	},
	basico: {
		minOperands: 2,
		maxOperands: 2,
		minInteger: 0,
		maxInteger: 99,
		minScale: 1,
		maxScale: 2,
		maxResult: 100,
		maxRegroups: 1,
	},
	intermediario: {
		minOperands: 2,
		maxOperands: 3,
		minInteger: 0,
		maxInteger: 999,
		minScale: 2,
		maxScale: 3,
		maxResult: 1000,
		maxRegroups: 2,
	},
	avancado: {
		minOperands: 2,
		maxOperands: 4,
		minInteger: 0,
		maxInteger: 9999,
		minScale: 3,
		maxScale: 3,
		maxResult: 10000,
		maxRegroups: 3,
	},
	superior: {
		minOperands: 2,
		maxOperands: 5,
		minInteger: 0,
		maxInteger: 99999,
		minScale: 3,
		maxScale: 4,
		maxResult: 100000,
		maxRegroups: 4,
	},
};

function resultFits(decimal: ScaledDecimal, maxResult: number): boolean {
	return decimal.units <= maxResult * pow10(decimal.scale);
}

function shiftedCandidate(
	decimal: ScaledDecimal,
	positions: number,
): ScaledDecimal | null {
	const shifted = shiftDecimal(decimal, positions);
	if (shifted.units <= 0 || shifted.scale > 4) {
		return null;
	}
	return shifted;
}

function dimensionsFor(
	level: Level,
	type: OperationType,
	operands: readonly ScaledDecimal[],
	result: ScaledDecimal,
	regroups: number,
): DifficultyDimensions {
	const differentScales =
		new Set(operands.map((operand) => operand.scale)).size > 1;
	return {
		magnitude: magnitudeScore(
			Math.max(result.units, ...operands.map((operand) => operand.units)),
		),
		estrutura: clampDimension(
			1 + (operands.length > 2 ? 1 : 0) + (differentScales ? 1 : 0),
		),
		etapas: clampDimension(operands.length + (regroups > 0 ? 1 : 0)),
		reagrupamento: clampDimension(regroups === 0 ? 1 : regroups),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(differentScales ? 3 : 2),
		dependencias: clampDimension(type === "subtracao" ? 3 : 2),
	};
}

function buildAddition(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const scale = rng.int(profile.minScale, profile.maxScale);
	const count = rng.int(profile.minOperands, profile.maxOperands);
	const operands: ScaledDecimal[] = [];

	for (let index = 0; index < count; index++) {
		operands.push(
			randomDecimal(
				rng,
				profile.minInteger,
				profile.maxInteger,
				index === 0 ? scale : 1,
				scale,
				"allow",
			),
		);
	}

	const commonUnits = operands.map((operand) => scaleDecimal(operand, scale));
	const result = trimDecimal({
		units: commonUnits.reduce((total, units) => total + units, 0),
		scale,
	});
	const regroups = countAdditionRegroups(commonUnits);

	if (
		result.units === 0 ||
		!resultFits(result, profile.maxResult) ||
		regroups > profile.maxRegroups
	) {
		return null;
	}

	const shiftedUp = shiftedCandidate(result, 1);
	const shiftedDown = shiftedCandidate(result, -1);
	const candidates: ScaledDecimal[] = [
		{ units: commonUnits.reduce((total, units) => total + units, 0), scale: 0 },
		{ units: result.units + pow10(result.scale), scale: result.scale },
		{ units: result.units - pow10(result.scale), scale: result.scale },
	];
	if (shiftedUp !== null) {
		candidates.push(shiftedUp);
	}
	if (shiftedDown !== null) {
		candidates.push(shiftedDown);
	}

	return makeExercise({
		generatorId: "GER-DEC-003",
		skillId: "rel.decimais",
		level,
		parameters: {
			tipo: "adicao",
			parcelas: operands.map(decimalNumber),
			resultado: decimalNumber(result),
			casas_decimais: scale,
			max_inteiros: profile.maxInteger,
			max_casas_decimais: profile.maxScale,
			max_resultado: profile.maxResult,
			max_parcelas: profile.maxOperands,
			max_reagrupamentos: profile.maxRegroups,
			reagrupamentos: regroups,
		},
		dimensions: dimensionsFor(level, "adicao", operands, result, regroups),
		statement: `Quanto é ${operands.map(formatDecimal).join(" + ")}?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(result),
		distractors: decimalDistractors(result, candidates, rng),
		explanation: `Alinhe as parcelas pela vírgula e complete com zeros à direita quando necessário. Some como se fossem inteiros e coloque a vírgula no resultado na mesma posição: ${operands.map(formatDecimal).join(" + ")} = ${formatDecimal(result)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decimal:adicao:${[...operands].map(formatDecimal).sort().join("+")}:${formatDecimal(result)}`,
	});
}

function buildSubtraction(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const scale = rng.int(profile.minScale, profile.maxScale);
	const first = randomDecimal(
		rng,
		profile.minInteger,
		profile.maxInteger,
		scale,
		scale,
		"allow",
	);
	const second = randomDecimal(
		rng,
		profile.minInteger,
		profile.maxInteger,
		1,
		scale,
		"allow",
	);
	const firstUnits = scaleDecimal(first, scale);
	const secondUnits = scaleDecimal(second, scale);
	const minuendo = firstUnits >= secondUnits ? first : second;
	const subtraendo = firstUnits >= secondUnits ? second : first;
	const result = subtractDecimals(minuendo, subtraendo);
	const regroups = countSubtractionRegroups(
		scaleDecimal(minuendo, scale),
		scaleDecimal(subtraendo, scale),
	);

	if (
		result.units === 0 ||
		!resultFits(result, profile.maxResult) ||
		regroups > profile.maxRegroups
	) {
		return null;
	}

	const sum = sumDecimals([minuendo, subtraendo]);
	const shiftedUp = shiftedCandidate(result, 1);
	const shiftedDown = shiftedCandidate(result, -1);
	const candidates: ScaledDecimal[] = [
		sum,
		{ units: Math.abs(firstUnits - secondUnits), scale: 0 },
		{ units: result.units + pow10(result.scale), scale: result.scale },
		{ units: result.units - pow10(result.scale), scale: result.scale },
	];
	if (shiftedUp !== null) {
		candidates.push(shiftedUp);
	}
	if (shiftedDown !== null) {
		candidates.push(shiftedDown);
	}

	return makeExercise({
		generatorId: "GER-DEC-003",
		skillId: "rel.decimais",
		level,
		parameters: {
			tipo: "subtracao",
			minuendo: decimalNumber(minuendo),
			subtraendo: decimalNumber(subtraendo),
			resultado: decimalNumber(result),
			casas_decimais: scale,
			max_inteiros: profile.maxInteger,
			max_casas_decimais: profile.maxScale,
			max_resultado: profile.maxResult,
			max_parcelas: 2,
			max_reagrupamentos: profile.maxRegroups,
			reagrupamentos: regroups,
		},
		dimensions: dimensionsFor(
			level,
			"subtracao",
			[minuendo, subtraendo],
			result,
			regroups,
		),
		statement: `Quanto é ${formatDecimal(minuendo)} − ${formatDecimal(subtraendo)}?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(result),
		distractors: decimalDistractors(result, candidates, rng),
		explanation: `Alinhe minuendo e subtraendo pela vírgula, complete com zeros e subtraia casa por casa. O resultado é ${formatDecimal(minuendo)} − ${formatDecimal(subtraendo)} = ${formatDecimal(result)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decimal:subtracao:${formatDecimal(minuendo)}-${formatDecimal(subtraendo)}:${formatDecimal(result)}`,
	});
}

function buildDecimalAddSubtract(
	context: GenerationContext,
): ExerciseInstance | null {
	const type: OperationType = context.rng.chance(0.5) ? "adicao" : "subtracao";
	return type === "adicao" ? buildAddition(context) : buildSubtraction(context);
}

export const decimalAddSubtractGenerator: Generator = {
	id: "GER-DEC-003",
	skillId: "rel.decimais",
	name: "Adição e subtração de decimais",
	generate(level, options) {
		return runGeneration(
			"GER-DEC-003",
			level,
			options,
			buildDecimalAddSubtract,
		);
	},
};
