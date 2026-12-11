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
import { decimalDistractors, randomDecimal } from "./decimal-shared";

type PowerOperation = "multiplicacao" | "divisao";

interface Profile {
	operations: readonly PowerOperation[];
	minPower: number;
	maxPower: number;
	minInteger: number;
	maxInteger: number;
	maxScale: number;
	maxResult: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		operations: ["multiplicacao"],
		minPower: 1,
		maxPower: 1,
		minInteger: 0,
		maxInteger: 9,
		maxScale: 1,
		maxResult: 99,
	},
	basico: {
		operations: ["multiplicacao", "divisao"],
		minPower: 1,
		maxPower: 2,
		minInteger: 0,
		maxInteger: 99,
		maxScale: 2,
		maxResult: 9900,
	},
	intermediario: {
		operations: ["multiplicacao", "divisao"],
		minPower: 1,
		maxPower: 3,
		minInteger: 0,
		maxInteger: 999,
		maxScale: 3,
		maxResult: 999000,
	},
	avancado: {
		operations: ["multiplicacao", "divisao"],
		minPower: 1,
		maxPower: 4,
		minInteger: 0,
		maxInteger: 9999,
		maxScale: 4,
		maxResult: 99990000,
	},
	superior: {
		operations: ["multiplicacao", "divisao"],
		minPower: 1,
		maxPower: 4,
		minInteger: 0,
		maxInteger: 99999,
		maxScale: 4,
		maxResult: 999990000,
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
	operation: PowerOperation,
	operand: ScaledDecimal,
	result: ScaledDecimal,
	power: number,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(Math.max(operand.units, result.units)),
		estrutura: clampDimension(2 + (operation === "divisao" ? 1 : 0)),
		etapas: 2,
		reagrupamento: clampDimension(power),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(power >= 3 ? 4 : 3),
		dependencias: 2,
	};
}

function buildPowersOfTen(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const operation = rng.pick(profile.operations);
	const power = rng.int(profile.minPower, profile.maxPower);
	const factor = pow10(power);
	const operand = randomDecimal(
		rng,
		profile.minInteger,
		profile.maxInteger,
		1,
		profile.maxScale,
		"allow",
	);
	const result = trimDecimal(
		operation === "multiplicacao"
			? shiftDecimal(operand, power)
			: shiftDecimal(operand, -power),
	);

	if (
		result.units === 0 ||
		result.scale > profile.maxScale ||
		!resultFits(result, profile.maxResult)
	) {
		return null;
	}

	const wrongDirection =
		operation === "multiplicacao"
			? shiftedCandidate(operand, -power)
			: shiftedCandidate(operand, power);
	const extraShift = shiftedCandidate(result, 1);
	const fewerShift = shiftedCandidate(result, -1);
	const wrongPower =
		operation === "multiplicacao"
			? shiftedCandidate(operand, power + 1)
			: shiftedCandidate(operand, -(power + 1));
	const candidates: ScaledDecimal[] = [operand];
	if (wrongDirection !== null) {
		candidates.push(wrongDirection);
	}
	if (extraShift !== null) {
		candidates.push(extraShift);
	}
	if (fewerShift !== null) {
		candidates.push(fewerShift);
	}
	if (wrongPower !== null) {
		candidates.push(wrongPower);
	}

	const symbol = operation === "multiplicacao" ? "×" : "÷";
	const direction = operation === "multiplicacao" ? "direita" : "esquerda";
	const placeWord = power === 1 ? "casa" : "casas";

	return makeExercise({
		generatorId: "GER-DEC-004",
		skillId: "rel.decimais",
		level,
		parameters: {
			tipo: operation,
			potencia: power,
			fator: factor,
			operando: decimalNumber(operand),
			resultado: decimalNumber(result),
			casas_decimais_operando: operand.scale,
			casas_decimais_resultado: result.scale,
			deslocamento: power,
			max_inteiros: profile.maxInteger,
			max_casas_decimais: profile.maxScale,
			max_resultado: profile.maxResult,
		},
		dimensions: dimensionsFor(level, operation, operand, result, power),
		statement: `Quanto é ${formatDecimal(operand)} ${symbol} ${formatNumber(factor)}?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(result),
		distractors: decimalDistractors(result, candidates, rng),
		explanation: `${operation === "multiplicacao" ? "Multiplicar" : "Dividir"} por ${formatNumber(factor)} desloca a vírgula ${power} ${placeWord} para a ${direction}. Em ${formatDecimal(operand)}, a vírgula passa a ficar ${power} ${placeWord} à ${direction}, resultando em ${formatDecimal(result)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decimal:potencia:${operation}:${power}:${formatDecimal(operand)}:${formatDecimal(result)}`,
	});
}

export const decimalPowersOfTenGenerator: Generator = {
	id: "GER-DEC-004",
	skillId: "rel.decimais",
	name: "Multiplicação e divisão por potências de 10",
	generate(level, options) {
		return runGeneration("GER-DEC-004", level, options, buildPowersOfTen);
	},
};
