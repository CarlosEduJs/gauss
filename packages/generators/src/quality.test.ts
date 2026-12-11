import { describe, expect, test } from "bun:test";

import {
	isCorrectAnswer,
	normalizeAnswerValue,
	parseNumber,
	valuesEqual,
} from "./answer";
import { PROXIMITY_UNITS } from "./generators/shared";
import type { GeneratorId } from "./ids";
import type { Level } from "./levels";
import { LEVELS } from "./levels";
import {
	countAdditionRegroups,
	countSubtractionRegroups,
	digitsOf,
	formatNumber,
	isPlaceValuePart,
	product,
	randomPartition,
	sum,
} from "./numbers";
import { getGenerator } from "./registry";
import { Rng } from "./rng";
import type { AnswerValue, ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);

const SIMPLE_DIVISORS = [12, 15, 16, 18, 20, 24, 25, 36, 48, 64];

const FACTOR_SIMPLE = [5, 9, 10, 11, 25, 100];
const FACTOR_DECOMPONIVEL = [
	12, 14, 15, 16, 18, 20, 24, 25, 30, 32, 36, 40, 48, 64,
];
const FACTOR_COMPENSAVEL = [25, 50, 99, 100, 101, 125, 200, 500];

function exercise(
	generatorId: GeneratorId,
	level: Level,
	seed: number,
): ExerciseInstance {
	return getGenerator(generatorId).generate(level, {
		seed,
		sequenceIndex: seed % 5,
	});
}

function numberParam(instance: ExerciseInstance, key: string): number {
	const value = instance.parameters[key];
	if (typeof value !== "number") {
		throw new TypeError(`Parâmetro ${key} não é numérico`);
	}
	return value;
}

function stringParam(instance: ExerciseInstance, key: string): string {
	const value = instance.parameters[key];
	if (typeof value !== "string") {
		throw new TypeError(`Parâmetro ${key} não é textual`);
	}
	return value;
}

function numberArrayParam(instance: ExerciseInstance, key: string): number[] {
	const value = instance.parameters[key];
	if (!Array.isArray(value)) {
		throw new TypeError(`Parâmetro ${key} não é uma lista`);
	}
	return value.map((item) => Number(item));
}

function answerNumbers(value: AnswerValue): number[] {
	const atoms = Array.isArray(value) ? value : [value];
	return atoms.map((atom) => Number(atom));
}

function mean(values: readonly number[]): number {
	return values.reduce((total, value) => total + value, 0) / values.length;
}

function meanDimension(
	generatorId: GeneratorId,
	level: Level,
	key: keyof ExerciseInstance["difficulty"]["dimensions"],
): number {
	return mean(
		SEEDS.map(
			(seed) => exercise(generatorId, level, seed).difficulty.dimensions[key],
		),
	);
}

function nearMultiple(value: number, unit: number): boolean {
	return Math.abs(value - Math.round(value / unit) * unit) <= 2;
}

function multiplicationMatchesStructure(
	structure: string,
	factors: readonly number[],
): boolean {
	switch (structure) {
		case "tabuada":
			return factors.every((factor) => factor <= 10);
		case "fator_simples":
			return factors.some((factor) => FACTOR_SIMPLE.includes(factor));
		case "dezena":
			return factors.some((factor) => factor % 10 === 0);
		case "decomponivel":
			return factors.some((factor) => FACTOR_DECOMPONIVEL.includes(factor));
		case "proximo_de_100":
			return factors.some((factor) => Math.abs(factor - 100) <= 2);
		case "compensavel":
			return factors.some((factor) => FACTOR_COMPENSAVEL.includes(factor));
		default:
			return false;
	}
}

function divisionMatchesStructure(structure: string, divisor: number): boolean {
	switch (structure) {
		case "tabuada":
			return divisor <= 10;
		case "divisor_dezena":
			return divisor % 10 === 0;
		case "simplificavel":
			return SIMPLE_DIVISORS.includes(divisor);
		case "decomponivel":
			return true;
		default:
			return false;
	}
}

interface Evaluation {
	value: number;
	exactDivisions: boolean;
	nonNegative: boolean;
	divisions: number;
}

function evaluateExpression(expression: string): Evaluation {
	const tokens =
		expression.match(/\d+|[()+\-−×÷]/g)?.map((token) => token) ?? [];
	let position = 0;
	let exactDivisions = true;
	let nonNegative = true;
	let divisions = 0;

	const peek = (): string | undefined => tokens[position];
	const next = (): string => {
		const token = tokens[position];
		position++;
		return token ?? "";
	};

	const parseFactor = (): number => {
		const token = next();
		if (/^\d+$/.test(token)) {
			return Number(token);
		}
		if (token === "(") {
			const value = parseExpression();
			if (next() !== ")") {
				throw new SyntaxError("Parêntese não fechado");
			}
			return value;
		}
		throw new SyntaxError(`Token inesperado: ${token}`);
	};

	const parseTerm = (): number => {
		let value = parseFactor();
		while (peek() === "×" || peek() === "÷") {
			const operator = next();
			const right = parseFactor();
			if (operator === "×") {
				value *= right;
			} else {
				if (right === 0 || value % right !== 0) {
					exactDivisions = false;
				}
				divisions++;
				value /= right;
			}
		}
		return value;
	};

	const parseExpression = (): number => {
		let value = parseTerm();
		while (peek() === "+" || peek() === "−") {
			const operator = next();
			const right = parseTerm();
			value = operator === "+" ? value + right : value - right;
			if (value < 0) {
				nonNegative = false;
			}
		}
		return value;
	};

	const value = parseExpression();
	if (position !== tokens.length) {
		throw new SyntaxError("Expressão com tokens sobrando");
	}
	return { value, exactDivisions, nonNegative, divisions };
}

interface AdditionLimit {
	minParcelas: number;
	maxParcelas: number;
	maxParcela: number;
	maxDigitos: number;
	maxReagrupamentos: number;
	maxResultado: number;
	proximidades: readonly string[];
	distribuicoes: readonly string[];
}

const ADDITION_LIMITS: Record<Level, AdditionLimit> = {
	inicial: {
		minParcelas: 2,
		maxParcelas: 2,
		maxParcela: 20,
		maxDigitos: 2,
		maxReagrupamentos: 1,
		maxResultado: 40,
		proximidades: ["nenhuma"],
		distribuicoes: ["uniforme", "balanceada"],
	},
	basico: {
		minParcelas: 2,
		maxParcelas: 2,
		maxParcela: 99,
		maxDigitos: 2,
		maxReagrupamentos: 1,
		maxResultado: 198,
		proximidades: ["nenhuma"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
	intermediario: {
		minParcelas: 2,
		maxParcelas: 3,
		maxParcela: 999,
		maxDigitos: 3,
		maxReagrupamentos: 2,
		maxResultado: 2997,
		proximidades: ["dezena", "centena"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
	avancado: {
		minParcelas: 3,
		maxParcelas: 4,
		maxParcela: 999,
		maxDigitos: 3,
		maxReagrupamentos: 3,
		maxResultado: 3996,
		proximidades: ["dezena", "centena"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
	superior: {
		minParcelas: 3,
		maxParcelas: 5,
		maxParcela: 9999,
		maxDigitos: 4,
		maxReagrupamentos: 4,
		maxResultado: 49995,
		proximidades: ["dezena", "centena", "milhar"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
};

interface SubtractionLimit {
	maxMinuendo: number;
	maxSubtraendo: number;
	minDiferenca: number;
	maxDiferenca: number;
	maxReagrupamentos: number;
	proximidades: readonly string[];
}

const SUBTRACTION_LIMITS: Record<Level, SubtractionLimit> = {
	inicial: {
		maxMinuendo: 20,
		maxSubtraendo: 10,
		minDiferenca: 1,
		maxDiferenca: 10,
		maxReagrupamentos: 0,
		proximidades: ["nenhuma"],
	},
	basico: {
		maxMinuendo: 99,
		maxSubtraendo: 50,
		minDiferenca: 5,
		maxDiferenca: 50,
		maxReagrupamentos: 1,
		proximidades: ["nenhuma"],
	},
	intermediario: {
		maxMinuendo: 999,
		maxSubtraendo: 500,
		minDiferenca: 20,
		maxDiferenca: 500,
		maxReagrupamentos: 2,
		proximidades: ["dezena", "centena"],
	},
	avancado: {
		maxMinuendo: 999,
		maxSubtraendo: 999,
		minDiferenca: 1,
		maxDiferenca: 100,
		maxReagrupamentos: 2,
		proximidades: ["dezena", "centena"],
	},
	superior: {
		maxMinuendo: 9999,
		maxSubtraendo: 9999,
		minDiferenca: 50,
		maxDiferenca: 5000,
		maxReagrupamentos: 3,
		proximidades: ["dezena", "centena", "milhar"],
	},
};

interface MultiplicationLimit {
	numFatores: readonly [number, number];
	maxFator: number;
	maxDigitos: number;
	maxProduto: number;
	estruturas: readonly string[];
}

const MULTIPLICATION_LIMITS: Record<Level, MultiplicationLimit> = {
	inicial: {
		numFatores: [2, 2],
		maxFator: 10,
		maxDigitos: 1,
		maxProduto: 100,
		estruturas: ["tabuada", "fator_simples"],
	},
	basico: {
		numFatores: [2, 2],
		maxFator: 99,
		maxDigitos: 2,
		maxProduto: 1000,
		estruturas: ["tabuada", "fator_simples", "dezena"],
	},
	intermediario: {
		numFatores: [2, 2],
		maxFator: 999,
		maxDigitos: 3,
		maxProduto: 10000,
		estruturas: ["decomponivel", "fator_simples", "dezena"],
	},
	avancado: {
		numFatores: [2, 3],
		maxFator: 999,
		maxDigitos: 3,
		maxProduto: 100000,
		estruturas: ["decomponivel", "proximo_de_100", "compensavel"],
	},
	superior: {
		numFatores: [3, 3],
		maxFator: 9999,
		maxDigitos: 4,
		maxProduto: 1000000,
		estruturas: ["decomponivel", "proximo_de_100", "compensavel"],
	},
};

interface DivisionLimit {
	maxDividendo: number;
	maxDivisor: number;
	minDivisor: number;
	maxQuociente: number;
	maxResto: number;
	estruturas: readonly string[];
}

const DIVISION_LIMITS: Record<Level, DivisionLimit> = {
	inicial: {
		maxDividendo: 50,
		maxDivisor: 5,
		minDivisor: 2,
		maxQuociente: 10,
		maxResto: 0,
		estruturas: ["tabuada"],
	},
	basico: {
		maxDividendo: 100,
		maxDivisor: 10,
		minDivisor: 2,
		maxQuociente: 20,
		maxResto: 0,
		estruturas: ["tabuada", "divisor_dezena"],
	},
	intermediario: {
		maxDividendo: 1000,
		maxDivisor: 50,
		minDivisor: 2,
		maxQuociente: 100,
		maxResto: 0,
		estruturas: ["divisor_dezena", "decomponivel"],
	},
	avancado: {
		maxDividendo: 10000,
		maxDivisor: 100,
		minDivisor: 2,
		maxQuociente: 500,
		maxResto: 0,
		estruturas: ["simplificavel"],
	},
	superior: {
		maxDividendo: 100000,
		maxDivisor: 999,
		minDivisor: 2,
		maxQuociente: 5000,
		maxResto: 9,
		estruturas: ["simplificavel", "decomponivel"],
	},
};

interface DecompositionLimit {
	minNumero: number;
	maxNumero: number;
	tipos: readonly string[];
	minPartes: number;
	maxPartes: number;
	aplicacoes: readonly string[];
	multiplas: boolean;
}

const DECOMPOSITION_LIMITS: Record<Level, DecompositionLimit> = {
	inicial: {
		minNumero: 0,
		maxNumero: 99,
		tipos: ["posicional"],
		minPartes: 2,
		maxPartes: 2,
		aplicacoes: ["nenhuma"],
		multiplas: false,
	},
	basico: {
		minNumero: 10,
		maxNumero: 999,
		tipos: ["aditiva"],
		minPartes: 2,
		maxPartes: 2,
		aplicacoes: ["adicao"],
		multiplas: false,
	},
	intermediario: {
		minNumero: 100,
		maxNumero: 9999,
		tipos: ["aditiva"],
		minPartes: 3,
		maxPartes: 4,
		aplicacoes: ["adicao", "subtracao"],
		multiplas: true,
	},
	avancado: {
		minNumero: 100,
		maxNumero: 9999,
		tipos: ["aditiva", "multiplicativa"],
		minPartes: 2,
		maxPartes: 3,
		aplicacoes: ["multiplicacao"],
		multiplas: true,
	},
	superior: {
		minNumero: 100,
		maxNumero: 99999,
		tipos: ["aditiva", "multiplicativa"],
		minPartes: 2,
		maxPartes: 5,
		aplicacoes: ["nenhuma", "adicao", "subtracao", "multiplicacao", "divisao"],
		multiplas: true,
	},
};

interface CompensationLimit {
	operacoes: readonly string[];
	bases: readonly number[];
	maxDistanciaBase: number;
	maxEtapas: number;
	minAjustes: number;
	maxAjustes: number;
}

const COMPENSATION_LIMITS: Record<Level, CompensationLimit> = {
	inicial: {
		operacoes: ["adicao", "subtracao"],
		bases: [10, 20],
		maxDistanciaBase: 1,
		maxEtapas: 2,
		minAjustes: 1,
		maxAjustes: 1,
	},
	basico: {
		operacoes: ["adicao", "subtracao"],
		bases: [50, 100],
		maxDistanciaBase: 3,
		maxEtapas: 3,
		minAjustes: 1,
		maxAjustes: 1,
	},
	intermediario: {
		operacoes: ["adicao", "subtracao"],
		bases: [50, 100, 200],
		maxDistanciaBase: 5,
		maxEtapas: 4,
		minAjustes: 1,
		maxAjustes: 2,
	},
	avancado: {
		operacoes: ["multiplicacao"],
		bases: [100],
		maxDistanciaBase: 2,
		maxEtapas: 4,
		minAjustes: 1,
		maxAjustes: 1,
	},
	superior: {
		operacoes: ["adicao", "subtracao", "multiplicacao"],
		bases: [100, 1000],
		maxDistanciaBase: 10,
		maxEtapas: 5,
		minAjustes: 1,
		maxAjustes: 2,
	},
};

interface CombinedLimit {
	minOperacoes: number;
	maxOperacoes: number;
	minOperandos: number;
	maxOperandos: number;
	tipos: readonly string[];
	prioridade: boolean;
	agrupamentos: readonly string[];
	maxIntermediario: number;
	maxResultado: number;
}

const COMBINED_LIMITS: Record<Level, CombinedLimit> = {
	inicial: {
		minOperacoes: 2,
		maxOperacoes: 2,
		minOperandos: 3,
		maxOperandos: 3,
		tipos: ["+", "−"],
		prioridade: false,
		agrupamentos: ["nenhum"],
		maxIntermediario: 20,
		maxResultado: 20,
	},
	basico: {
		minOperacoes: 2,
		maxOperacoes: 2,
		minOperandos: 3,
		maxOperandos: 3,
		tipos: ["+", "−", "×"],
		prioridade: true,
		agrupamentos: ["nenhum"],
		maxIntermediario: 50,
		maxResultado: 50,
	},
	intermediario: {
		minOperacoes: 3,
		maxOperacoes: 3,
		minOperandos: 4,
		maxOperandos: 4,
		tipos: ["+", "−", "×", "÷"],
		prioridade: true,
		agrupamentos: ["nenhum", "um_nivel"],
		maxIntermediario: 100,
		maxResultado: 100,
	},
	avancado: {
		minOperacoes: 3,
		maxOperacoes: 4,
		minOperandos: 4,
		maxOperandos: 5,
		tipos: ["+", "−", "×", "÷"],
		prioridade: true,
		agrupamentos: ["um_nivel", "aninhado"],
		maxIntermediario: 1000,
		maxResultado: 1000,
	},
	superior: {
		minOperacoes: 4,
		maxOperacoes: 5,
		minOperandos: 5,
		maxOperandos: 6,
		tipos: ["+", "−", "×", "÷"],
		prioridade: true,
		agrupamentos: ["um_nivel", "aninhado"],
		maxIntermediario: 10000,
		maxResultado: 10000,
	},
};

describe("limites dos parâmetros", () => {
	test("adição respeita as faixas de cada nível", () => {
		for (const level of LEVELS) {
			const limit = ADDITION_LIMITS[level];
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-001", level, seed);
				const parcels = numberArrayParam(instance, "parcelas");
				const proximity = stringParam(instance, "proximidade_base");
				const distribution = stringParam(instance, "distribuicao");
				const parcelCount = numberParam(instance, "num_parcelas");

				expect(numberParam(instance, "max_parcela")).toBe(limit.maxParcela);
				expect(numberParam(instance, "max_digitos")).toBe(limit.maxDigitos);
				expect(numberParam(instance, "max_reagrupamentos")).toBe(
					limit.maxReagrupamentos,
				);
				expect(numberParam(instance, "max_resultado")).toBe(limit.maxResultado);
				expect(parcelCount).toBeGreaterThanOrEqual(limit.minParcelas);
				expect(parcelCount).toBeLessThanOrEqual(limit.maxParcelas);
				expect(parcels).toHaveLength(parcelCount);
				expect(limit.proximidades).toContain(proximity);
				expect(limit.distribuicoes).toContain(distribution);
				expect(instance.expected_answer).toBe(sum(parcels));
				expect(sum(parcels)).toBeLessThanOrEqual(limit.maxResultado);
				expect(countAdditionRegroups(parcels)).toBeLessThanOrEqual(
					limit.maxReagrupamentos,
				);
				expect(parcels.every((parcel) => parcel === 1)).toBe(false);

				for (const parcel of parcels) {
					expect(Number.isInteger(parcel)).toBe(true);
					expect(parcel).toBeGreaterThanOrEqual(1);
					expect(parcel).toBeLessThanOrEqual(limit.maxParcela);
					expect(digitsOf(parcel)).toBeLessThanOrEqual(limit.maxDigitos);
				}

				if (proximity !== "nenhuma") {
					const unit =
						PROXIMITY_UNITS[proximity as keyof typeof PROXIMITY_UNITS];
					expect(parcels.some((parcel) => nearMultiple(parcel, unit))).toBe(
						true,
					);
				}
			}
		}
	});

	test("subtração respeita as faixas de cada nível", () => {
		for (const level of LEVELS) {
			const limit = SUBTRACTION_LIMITS[level];
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-002", level, seed);
				const minuendo = numberParam(instance, "minuendo");
				const subtraendo = numberParam(instance, "subtraendo");
				const difference = numberParam(instance, "diferenca");
				const proximity = stringParam(instance, "proximidade_base");

				expect(numberParam(instance, "max_minuendo")).toBe(limit.maxMinuendo);
				expect(numberParam(instance, "max_subtraendo")).toBe(
					limit.maxSubtraendo,
				);
				expect(numberParam(instance, "min_diferenca")).toBe(limit.minDiferenca);
				expect(numberParam(instance, "max_diferenca")).toBe(limit.maxDiferenca);
				expect(numberParam(instance, "max_reagrupamentos")).toBe(
					limit.maxReagrupamentos,
				);
				expect(instance.parameters.permite_negativo).toBe(false);
				expect(limit.proximidades).toContain(proximity);

				expect(Number.isInteger(minuendo)).toBe(true);
				expect(Number.isInteger(subtraendo)).toBe(true);
				expect(minuendo).toBeGreaterThanOrEqual(1);
				expect(minuendo).toBeLessThanOrEqual(limit.maxMinuendo);
				expect(subtraendo).toBeGreaterThanOrEqual(1);
				expect(subtraendo).toBeLessThanOrEqual(limit.maxSubtraendo);
				expect(minuendo).toBeGreaterThan(subtraendo);
				expect(difference).toBe(minuendo - subtraendo);
				expect(difference).toBeGreaterThanOrEqual(limit.minDiferenca);
				expect(difference).toBeLessThanOrEqual(limit.maxDiferenca);
				expect(
					countSubtractionRegroups(minuendo, subtraendo),
				).toBeLessThanOrEqual(limit.maxReagrupamentos);
				expect(instance.expected_answer).toBe(difference);

				if (proximity !== "nenhuma") {
					const unit =
						PROXIMITY_UNITS[proximity as keyof typeof PROXIMITY_UNITS];
					expect(
						[minuendo, subtraendo].some((value) => nearMultiple(value, unit)),
					).toBe(true);
				}
			}
		}
	});

	test("multiplicação respeita as faixas de cada nível", () => {
		for (const level of LEVELS) {
			const limit = MULTIPLICATION_LIMITS[level];
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-003", level, seed);
				const factors = numberArrayParam(instance, "fatores");
				const factorCount = numberParam(instance, "num_fatores");
				const structure = stringParam(instance, "estrutura");
				const maxEtapas = numberParam(instance, "max_etapas");

				expect(numberParam(instance, "max_fator")).toBe(limit.maxFator);
				expect(numberParam(instance, "max_digitos")).toBe(limit.maxDigitos);
				expect(numberParam(instance, "max_produto")).toBe(limit.maxProduto);
				expect(factorCount).toBeGreaterThanOrEqual(limit.numFatores[0]);
				expect(factorCount).toBeLessThanOrEqual(limit.numFatores[1]);
				expect(factors).toHaveLength(factorCount);
				expect(limit.estruturas).toContain(structure);
				expect(multiplicationMatchesStructure(structure, factors)).toBe(true);

				for (const factor of factors) {
					expect(Number.isInteger(factor)).toBe(true);
					expect(factor).toBeGreaterThanOrEqual(2);
					expect(factor).toBeLessThanOrEqual(limit.maxFator);
					expect(digitsOf(factor)).toBeLessThanOrEqual(limit.maxDigitos);
				}

				expect(product(factors)).toBe(Number(instance.expected_answer));
				expect(product(factors)).toBeLessThanOrEqual(limit.maxProduto);
				const steps = structure === "tabuada" ? 1 : factorCount + 1;
				expect(steps).toBeLessThanOrEqual(maxEtapas);
			}
		}
	});

	test("divisão respeita as faixas de cada nível", () => {
		for (const level of LEVELS) {
			const limit = DIVISION_LIMITS[level];
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-004", level, seed);
				const dividend = numberParam(instance, "dividendo");
				const divisor = numberParam(instance, "divisor");
				const quotient = numberParam(instance, "quociente");
				const remainder = numberParam(instance, "resto");
				const structure = stringParam(instance, "estrutura");
				const exact = instance.parameters.exato;

				expect(numberParam(instance, "max_dividendo")).toBe(limit.maxDividendo);
				expect(numberParam(instance, "max_divisor")).toBe(limit.maxDivisor);
				expect(numberParam(instance, "min_divisor")).toBe(limit.minDivisor);
				expect(numberParam(instance, "max_quociente")).toBe(limit.maxQuociente);
				expect(numberParam(instance, "max_resto")).toBe(limit.maxResto);
				expect(limit.estruturas).toContain(structure);
				expect(divisionMatchesStructure(structure, divisor)).toBe(true);

				expect(Number.isInteger(divisor)).toBe(true);
				expect(divisor).toBeGreaterThanOrEqual(limit.minDivisor);
				expect(divisor).toBeLessThanOrEqual(limit.maxDivisor);
				expect(divisor).toBeGreaterThanOrEqual(2);
				expect(Number.isInteger(dividend)).toBe(true);
				expect(dividend).toBeGreaterThanOrEqual(1);
				expect(dividend).toBeLessThanOrEqual(limit.maxDividendo);
				expect(Number.isInteger(quotient)).toBe(true);
				expect(quotient).toBeGreaterThanOrEqual(1);
				expect(quotient).toBeLessThanOrEqual(limit.maxQuociente);
				if (structure === "tabuada") {
					expect(quotient).toBeLessThanOrEqual(10);
				}

				expect(remainder).toBeGreaterThanOrEqual(0);
				expect(remainder).toBeLessThan(divisor);
				expect(remainder).toBeLessThanOrEqual(limit.maxResto);
				expect(dividend).toBe(divisor * quotient + remainder);
				expect(exact).toBe(remainder === 0);

				if (remainder === 0) {
					expect(instance.answer_type).toBe("integer");
					expect(instance.expected_answer).toBe(quotient);
				} else {
					expect(level).toBe("superior");
					expect(instance.answer_type).toBe("term_set");
					expect(answerNumbers(instance.expected_answer)).toEqual([
						quotient,
						remainder,
					]);
				}
			}
		}
	});

	test("decomposição respeita as faixas de cada nível", () => {
		for (const level of LEVELS) {
			const limit = DECOMPOSITION_LIMITS[level];
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-005", level, seed);
				const target = numberParam(instance, "numero_referencia");
				const type = stringParam(instance, "tipo");
				const partCount = numberParam(instance, "qtd_partes");
				const restriction = stringParam(instance, "restricao");
				const application = stringParam(instance, "aplicacao");
				const operand = instance.parameters.aplicacao_operando;
				const parts = numberArrayParam(instance, "partes");

				expect(Number.isInteger(target)).toBe(true);
				expect(target).toBeGreaterThanOrEqual(limit.minNumero);
				expect(target).toBeLessThanOrEqual(limit.maxNumero);
				expect(limit.tipos).toContain(type);
				expect(partCount).toBeGreaterThanOrEqual(limit.minPartes);
				expect(partCount).toBeLessThanOrEqual(limit.maxPartes);
				expect(limit.aplicacoes).toContain(application);
				expect(instance.parameters.multiplas).toBe(limit.multiplas);
				expect(parts).toHaveLength(partCount);
				expect(answerNumbers(instance.expected_answer)).toHaveLength(partCount);
				expect(answerNumbers(instance.expected_answer)).toEqual(parts);
				expect(restriction).toBe(
					type === "posicional"
						? "potencias_de_10"
						: type === "multiplicativa"
							? "fatores"
							: "parcelas_inteiras",
				);

				if (application === "nenhuma") {
					expect(operand).toBeNull();
				} else {
					expect(typeof operand).toBe("number");
					const numericOperand = Number(operand);
					expect(Number.isInteger(numericOperand)).toBe(true);
					if (application === "adicao") {
						expect(numericOperand).toBeGreaterThanOrEqual(1);
						expect(numericOperand).toBeLessThanOrEqual(99);
					} else if (application === "subtracao") {
						expect(numericOperand).toBeGreaterThanOrEqual(1);
						expect(numericOperand).toBeLessThanOrEqual(target);
					} else {
						expect(numericOperand).toBeGreaterThanOrEqual(2);
						expect(numericOperand).toBeLessThanOrEqual(9);
					}
				}

				if (type === "posicional") {
					expect(parts.every((part) => isPlaceValuePart(part))).toBe(true);
					expect(sum(parts)).toBe(target);
				} else if (type === "multiplicativa") {
					expect(parts.every((part) => part >= 2)).toBe(true);
					expect(product(parts)).toBe(target);
				} else {
					expect(parts.every((part) => part >= 1)).toBe(true);
					expect(sum(parts)).toBe(target);
				}
			}
		}
	});

	test("compensação respeita as faixas de cada nível", () => {
		for (const level of LEVELS) {
			const limit = COMPENSATION_LIMITS[level];
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-006", level, seed);
				const operation = stringParam(instance, "operacao");
				const base = numberParam(instance, "base");
				const distance = numberParam(instance, "distancia_base");
				const nearValue = numberParam(instance, "valor_original");
				const compensated = numberParam(instance, "valor_compensado");
				const left = numberParam(instance, "operando_esquerdo");
				const right = numberParam(instance, "operando_direito");
				const result = numberParam(instance, "resultado");
				const nearSide = stringParam(instance, "valor_near_lado");
				const adjustment = stringParam(instance, "tipo_ajuste");
				const adjustments = numberParam(instance, "qtd_ajustes");

				expect(limit.operacoes).toContain(operation);
				expect(limit.bases).toContain(base);
				expect(compensated).toBe(base);
				expect(distance).toBeGreaterThanOrEqual(1);
				expect(distance).toBeLessThanOrEqual(
					Math.min(limit.maxDistanciaBase, Math.floor(base / 10)),
				);
				expect(Math.abs(nearValue - base)).toBe(distance);
				expect(adjustment).toBe(nearValue > base ? "positivo" : "negativo");
				expect(adjustments).toBeGreaterThanOrEqual(limit.minAjustes);
				expect(adjustments).toBeLessThanOrEqual(limit.maxAjustes);
				expect(numberParam(instance, "max_etapas")).toBe(limit.maxEtapas);
				expect(["left", "right"]).toContain(nearSide);
				expect(nearSide === "left" ? left : right).toBe(nearValue);
				expect(left).toBeGreaterThanOrEqual(1);
				expect(right).toBeGreaterThanOrEqual(1);
				expect(result).toBeGreaterThanOrEqual(0);
				expect(instance.expected_answer).toBe(result);

				const arithmetic =
					operation === "adicao"
						? left + right
						: operation === "subtracao"
							? left - right
							: left * right;
				expect(result).toBe(arithmetic);

				if (operation === "multiplicacao") {
					expect(nearSide).toBe("left");
					expect(right).toBeGreaterThanOrEqual(2);
					expect(right).toBeLessThanOrEqual(99);
				}
			}
		}
	});

	test("operações combinadas respeitam as faixas de cada nível", () => {
		for (const level of LEVELS) {
			const limit = COMBINED_LIMITS[level];
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-007", level, seed);
				const operations = numberParam(instance, "num_operacoes");
				const operands = numberParam(instance, "num_operandos");
				const types = instance.parameters.tipos_operacao;
				const grouping = stringParam(instance, "agrupamento");
				const expression = stringParam(instance, "expressao");
				const result = numberParam(instance, "resultado");
				const intermediates = numberArrayParam(
					instance,
					"resultados_intermediarios",
				);

				expect(numberParam(instance, "max_intermediario")).toBe(
					limit.maxIntermediario,
				);
				expect(numberParam(instance, "max_resultado")).toBe(limit.maxResultado);
				expect(instance.parameters.permite_negativo).toBe(false);
				expect(instance.parameters.prioridade).toBe(limit.prioridade);
				expect(limit.agrupamentos).toContain(grouping);
				expect(operations).toBeGreaterThanOrEqual(limit.minOperacoes);
				expect(operations).toBeLessThanOrEqual(limit.maxOperacoes);
				expect(operands).toBeGreaterThanOrEqual(limit.minOperandos);
				expect(operands).toBeLessThanOrEqual(limit.maxOperandos);
				expect(Array.isArray(types)).toBe(true);
				for (const type of types as string[]) {
					expect(limit.tipos).toContain(type);
				}

				const operators = expression.match(/[+−×÷]/g) ?? [];
				const operandTokens = expression.match(/\d+/g) ?? [];
				expect(operators).toHaveLength(operations);
				expect(operandTokens).toHaveLength(operands);
				expect(expression).not.toMatch(/÷\s*0\b/);

				expect(intermediates.length).toBeGreaterThan(0);
				for (const value of intermediates) {
					expect(Number.isInteger(value)).toBe(true);
					expect(value).toBeGreaterThanOrEqual(0);
					expect(value).toBeLessThanOrEqual(limit.maxIntermediario);
				}

				expect(result).toBe(Number(instance.expected_answer));
				expect(result).toBeGreaterThanOrEqual(0);
				expect(result).toBeLessThanOrEqual(limit.maxResultado);
				const evaluated = evaluateExpression(expression);
				expect(evaluated.value).toBe(result);
				expect(evaluated.exactDivisions).toBe(true);
				expect(evaluated.nonNegative).toBe(true);
			}
		}
	});
});

interface LevelMetrics {
	score: number;
	reasoning: number;
	magnitude: number;
}

function levelMetrics(generatorId: GeneratorId, level: Level): LevelMetrics {
	const scores: number[] = [];
	const reasoning: number[] = [];
	const magnitude: number[] = [];

	for (const seed of SEEDS) {
		const instance = exercise(generatorId, level, seed);
		const dimensions = instance.difficulty.dimensions;
		scores.push(instance.difficulty.score);
		magnitude.push(dimensions.magnitude);
		reasoning.push(
			dimensions.estrutura +
				dimensions.etapas +
				dimensions.reagrupamento +
				dimensions.familiaridade +
				dimensions.flexibilidade +
				dimensions.dependencias,
		);
	}

	return {
		score: mean(scores),
		reasoning: mean(reasoning),
		magnitude: mean(magnitude),
	};
}

describe("progressão de dificuldade", () => {
	test("cada nível superior exige mais raciocínio, não apenas números maiores", () => {
		const generatorIds: readonly GeneratorId[] = [
			"GER-ARI-001",
			"GER-ARI-002",
			"GER-ARI-003",
			"GER-ARI-004",
			"GER-ARI-005",
			"GER-ARI-006",
			"GER-ARI-007",
		];

		for (const generatorId of generatorIds) {
			const metrics = LEVELS.map((level) => levelMetrics(generatorId, level));
			const first = metrics[0] as LevelMetrics;
			const last = metrics[metrics.length - 1] as LevelMetrics;

			for (let index = 1; index < metrics.length; index++) {
				const previous = metrics[index - 1] as LevelMetrics;
				const current = metrics[index] as LevelMetrics;
				expect(current.score).toBeGreaterThanOrEqual(
					previous.score - Number.EPSILON,
				);
				expect(current.reasoning).toBeGreaterThanOrEqual(
					previous.reasoning - Number.EPSILON,
				);
			}

			expect(last.score).toBeGreaterThan(first.score);
			expect(last.reasoning).toBeGreaterThan(first.reasoning);
			expect(last.reasoning - first.reasoning).toBeGreaterThan(1);
			expect(last.magnitude).toBeGreaterThanOrEqual(first.magnitude);

			const reasoningKeys = [
				"estrutura",
				"etapas",
				"familiaridade",
				"flexibilidade",
				"dependencias",
			] as const;
			const increased = reasoningKeys.some(
				(key) =>
					meanDimension(generatorId, "superior", key) >
					meanDimension(generatorId, "inicial", key) + 0.5,
			);
			expect(increased).toBe(true);
		}
	});
});

function uniqueCount(values: readonly unknown[]): number {
	return new Set(values).size;
}

describe("diversidade", () => {
	test("adição varia distribuições, proximidades e quantidades de parcelas", () => {
		for (const level of LEVELS) {
			const limit = ADDITION_LIMITS[level];
			const distributions: string[] = [];
			const proximities: string[] = [];
			const parcelCounts: number[] = [];
			const keys: string[] = [];

			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-001", level, seed);
				distributions.push(stringParam(instance, "distribuicao"));
				proximities.push(stringParam(instance, "proximidade_base"));
				parcelCounts.push(numberParam(instance, "num_parcelas"));
				keys.push(instance.metadata.structure_key);
			}

			expect(uniqueCount(distributions)).toBeGreaterThanOrEqual(
				Math.min(2, limit.distribuicoes.length),
			);
			expect(uniqueCount(proximities)).toBeGreaterThanOrEqual(
				Math.min(2, limit.proximidades.length),
			);
			expect(uniqueCount(parcelCounts)).toBeGreaterThanOrEqual(
				Math.min(2, limit.maxParcelas - limit.minParcelas + 1),
			);
			expect(uniqueCount(keys)).toBeGreaterThanOrEqual(8);
		}
	});

	test("subtração varia proximidades, diferenças e estruturas", () => {
		for (const level of LEVELS) {
			const limit = SUBTRACTION_LIMITS[level];
			const proximities: string[] = [];
			const differences: number[] = [];
			const keys: string[] = [];

			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-002", level, seed);
				proximities.push(stringParam(instance, "proximidade_base"));
				differences.push(numberParam(instance, "diferenca"));
				keys.push(instance.metadata.structure_key);
			}

			expect(uniqueCount(proximities)).toBeGreaterThanOrEqual(
				Math.min(2, limit.proximidades.length),
			);
			expect(uniqueCount(differences)).toBeGreaterThanOrEqual(8);
			expect(uniqueCount(keys)).toBeGreaterThanOrEqual(8);
		}
	});

	test("multiplicação varia estruturas e combinações de fatores", () => {
		for (const level of LEVELS) {
			const limit = MULTIPLICATION_LIMITS[level];
			const structures: string[] = [];
			const factorKeys: string[] = [];
			const keys: string[] = [];

			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-003", level, seed);
				const factors = numberArrayParam(instance, "fatores");
				structures.push(stringParam(instance, "estrutura"));
				factorKeys.push([...factors].sort((a, b) => a - b).join("×"));
				keys.push(instance.metadata.structure_key);
			}

			expect(uniqueCount(structures)).toBeGreaterThanOrEqual(
				Math.min(2, limit.estruturas.length),
			);
			expect(uniqueCount(factorKeys)).toBeGreaterThanOrEqual(8);
			expect(uniqueCount(keys)).toBeGreaterThanOrEqual(8);
		}
	});

	test("divisão varia estruturas e, no superior, exatidão e resto", () => {
		for (const level of LEVELS) {
			const limit = DIVISION_LIMITS[level];
			const structures: string[] = [];
			const keys: string[] = [];
			const exactness: boolean[] = [];

			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-004", level, seed);
				structures.push(stringParam(instance, "estrutura"));
				keys.push(instance.metadata.structure_key);
				exactness.push(Boolean(instance.parameters.exato));
			}

			expect(uniqueCount(structures)).toBeGreaterThanOrEqual(
				Math.min(2, limit.estruturas.length),
			);
			expect(uniqueCount(keys)).toBeGreaterThanOrEqual(8);
			if (level === "superior") {
				expect(uniqueCount(exactness)).toBe(2);
			} else {
				expect(exactness.every((value) => value)).toBe(true);
			}
		}
	});

	test("decomposição varia tipos, aplicações, partes e valores", () => {
		for (const level of LEVELS) {
			const limit = DECOMPOSITION_LIMITS[level];
			const types: string[] = [];
			const applications: string[] = [];
			const partCounts: number[] = [];
			const keys: string[] = [];

			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-005", level, seed);
				types.push(stringParam(instance, "tipo"));
				applications.push(stringParam(instance, "aplicacao"));
				partCounts.push(numberParam(instance, "qtd_partes"));
				keys.push(instance.metadata.structure_key);
			}

			expect(uniqueCount(types)).toBeGreaterThanOrEqual(
				Math.min(2, limit.tipos.length),
			);
			expect(uniqueCount(applications)).toBeGreaterThanOrEqual(
				Math.min(2, limit.aplicacoes.length),
			);
			expect(uniqueCount(partCounts)).toBeGreaterThanOrEqual(
				Math.min(2, limit.maxPartes - limit.minPartes + 1),
			);
			expect(uniqueCount(keys)).toBeGreaterThanOrEqual(8);
		}
	});

	test("compensação varia operações, bases e sentidos do ajuste", () => {
		for (const level of LEVELS) {
			const limit = COMPENSATION_LIMITS[level];
			const operations: string[] = [];
			const bases: number[] = [];
			const adjustments: string[] = [];
			const keys: string[] = [];

			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-006", level, seed);
				operations.push(stringParam(instance, "operacao"));
				bases.push(numberParam(instance, "base"));
				adjustments.push(stringParam(instance, "tipo_ajuste"));
				keys.push(instance.metadata.structure_key);
			}

			expect(uniqueCount(operations)).toBeGreaterThanOrEqual(
				Math.min(2, limit.operacoes.length),
			);
			expect(uniqueCount(bases)).toBeGreaterThanOrEqual(
				Math.min(2, limit.bases.length),
			);
			expect(uniqueCount(adjustments)).toBe(2);
			expect(uniqueCount(keys)).toBeGreaterThanOrEqual(8);
		}
	});

	test("operações combinadas variam expressões e quantidades", () => {
		for (const level of LEVELS) {
			const limit = COMBINED_LIMITS[level];
			const operationCounts: number[] = [];
			const operandCounts: number[] = [];
			const keys: string[] = [];

			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-007", level, seed);
				operationCounts.push(numberParam(instance, "num_operacoes"));
				operandCounts.push(numberParam(instance, "num_operandos"));
				keys.push(instance.metadata.structure_key);
			}

			expect(uniqueCount(operationCounts)).toBeGreaterThanOrEqual(
				Math.min(2, limit.maxOperacoes - limit.minOperacoes + 1),
			);
			expect(uniqueCount(operandCounts)).toBeGreaterThanOrEqual(
				Math.min(2, limit.maxOperandos - limit.minOperandos + 1),
			);
			expect(uniqueCount(keys)).toBeGreaterThanOrEqual(20);
		}
	});
});

function canonicalAnswer(value: AnswerValue, unordered: boolean): string {
	const normalized = normalizeAnswerValue(value);
	const atoms = Array.isArray(normalized) ? normalized : [normalized];
	const numbers = atoms.map((atom) =>
		typeof atom === "number" ? atom : Number(atom),
	);
	const ordered = unordered
		? [...numbers].sort((left, right) => left - right)
		: numbers;
	return JSON.stringify(ordered);
}

describe("distratores", () => {
	test("são bem formados, distintos entre si e diferentes da resposta", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				for (const generatorId of [
					"GER-ARI-001",
					"GER-ARI-002",
					"GER-ARI-003",
					"GER-ARI-004",
					"GER-ARI-005",
					"GER-ARI-006",
					"GER-ARI-007",
				] as const) {
					const instance = exercise(generatorId, level, seed);
					const unordered = generatorId === "GER-ARI-005";
					const expectedKey = canonicalAnswer(
						instance.expected_answer,
						unordered,
					);

					expect(instance.distractors).toHaveLength(3);
					const keys = instance.distractors.map((distractor) =>
						canonicalAnswer(distractor, unordered),
					);
					expect(uniqueCount(keys)).toBe(keys.length);
					expect(keys).not.toContain(expectedKey);

					for (const distractor of instance.distractors) {
						expect(isCorrectAnswer(instance, distractor)).toBe(false);
						if (instance.answer_type === "integer") {
							expect(typeof distractor).toBe("number");
							const value = Number(distractor);
							expect(Number.isInteger(value)).toBe(true);
							expect(value).toBeGreaterThanOrEqual(0);
							expect(value).not.toBe(Number(instance.expected_answer));
						} else {
							expect(Array.isArray(distractor)).toBe(true);
							const values = answerNumbers(distractor);
							const expectedValues = answerNumbers(instance.expected_answer);
							expect(values).toHaveLength(expectedValues.length);
							for (const value of values) {
								expect(Number.isInteger(value)).toBe(true);
								expect(value).toBeGreaterThanOrEqual(0);
							}
							if (
								generatorId === "GER-ARI-004" &&
								numberParam(instance, "resto") > 0
							) {
								expect(values[1]).toBeLessThan(
									numberParam(instance, "divisor"),
								);
							}
						}
					}
				}
			}
		}
	});
});

function assertExplanationContainsAnswer(instance: ExerciseInstance): void {
	const values = answerNumbers(instance.expected_answer);
	for (const value of values) {
		expect(instance.explanation).toContain(formatNumber(value));
	}
}

describe("explicações", () => {
	test("correspondem à operação e à resposta geradas", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				for (const generatorId of [
					"GER-ARI-001",
					"GER-ARI-002",
					"GER-ARI-003",
					"GER-ARI-004",
					"GER-ARI-005",
					"GER-ARI-006",
					"GER-ARI-007",
				] as const) {
					const instance = exercise(generatorId, level, seed);
					const explanation = instance.explanation;

					expect(explanation.length).toBeGreaterThan(0);
					expect(explanation).not.toBe(instance.statement);
					expect(explanation).not.toMatch(/undefined|NaN|Infinity|\{|\}/);
					assertExplanationContainsAnswer(instance);

					switch (generatorId) {
						case "GER-ARI-001": {
							for (const parcel of numberArrayParam(instance, "parcelas")) {
								expect(instance.statement).toContain(formatNumber(parcel));
							}
							expect(instance.statement).toContain("+");
							break;
						}
						case "GER-ARI-002": {
							expect(instance.statement).toContain(
								formatNumber(numberParam(instance, "minuendo")),
							);
							expect(instance.statement).toContain(
								formatNumber(numberParam(instance, "subtraendo")),
							);
							expect(instance.statement).toContain("−");
							break;
						}
						case "GER-ARI-003": {
							for (const factor of numberArrayParam(instance, "fatores")) {
								expect(instance.statement).toContain(formatNumber(factor));
							}
							expect(instance.statement).toContain("×");
							break;
						}
						case "GER-ARI-004": {
							const dividend = numberParam(instance, "dividendo");
							const divisor = numberParam(instance, "divisor");
							const quotient = numberParam(instance, "quociente");
							const remainder = numberParam(instance, "resto");
							expect(instance.statement).toContain(formatNumber(dividend));
							expect(instance.statement).toContain(formatNumber(divisor));
							expect(instance.statement).toContain("÷");
							expect(explanation).toContain(formatNumber(quotient));
							if (remainder > 0) {
								expect(explanation).toContain(formatNumber(remainder));
								expect(instance.statement).not.toContain(
									formatNumber(quotient),
								);
							}
							break;
						}
						case "GER-ARI-005": {
							const target = numberParam(instance, "numero_referencia");
							expect(instance.statement).toContain(formatNumber(target));
							for (const part of numberArrayParam(instance, "partes")) {
								expect(explanation).toContain(formatNumber(part));
							}
							break;
						}
						case "GER-ARI-006": {
							expect(explanation).toContain(
								formatNumber(numberParam(instance, "base")),
							);
							expect(explanation).toContain(
								formatNumber(numberParam(instance, "resultado")),
							);
							break;
						}
						case "GER-ARI-007": {
							const expression = stringParam(instance, "expressao");
							expect(instance.statement).toContain(expression);
							expect(explanation).toContain(expression);
							break;
						}
					}
				}
			}
		}
	});
});

describe("casos extremos", () => {
	test("zero e um são tratados corretamente", () => {
		expect(parseNumber("0")).toBe(0);
		expect(parseNumber("1")).toBe(1);
		expect(parseNumber("1.000")).toBe(1000);
		expect(parseNumber("1,5")).toBe(1.5);
		expect(parseNumber("")).toBeNull();
		expect(parseNumber("abc")).toBeNull();
		expect(formatNumber(0)).toBe("0");
		expect(formatNumber(1)).toBe("1");
		expect(formatNumber(1000)).toBe("1.000");

		expect(isPlaceValuePart(0)).toBe(false);
		expect(isPlaceValuePart(1)).toBe(true);
		expect(isPlaceValuePart(10)).toBe(true);
		expect(isPlaceValuePart(20)).toBe(true);
		expect(isPlaceValuePart(11)).toBe(false);
		expect(isPlaceValuePart(100)).toBe(true);

		expect(countAdditionRegroups([])).toBe(0);
		expect(countAdditionRegroups([0, 0])).toBe(0);
		expect(countAdditionRegroups([4, 5])).toBe(0);
		expect(countAdditionRegroups([5, 5])).toBe(1);
		expect(countAdditionRegroups([1, 9])).toBe(1);
		expect(countSubtractionRegroups(10, 10)).toBe(0);
		expect(countSubtractionRegroups(20, 10)).toBe(0);
		expect(countSubtractionRegroups(10, 9)).toBe(1);
		expect(countSubtractionRegroups(100, 1)).toBe(2);

		expect(randomPartition(new Rng(1), 4, 5)).toBeNull();
		expect(randomPartition(new Rng(1), 5, 1)).toEqual([5]);
		expect(randomPartition(new Rng(1), 5, 5)?.every((part) => part === 1)).toBe(
			true,
		);

		expect(valuesEqual(10, "10")).toBe(true);
		expect(valuesEqual(10, "10,0")).toBe(true);
		expect(valuesEqual([3, 2], [3, 2])).toBe(true);
		expect(valuesEqual([3, 2], [2, 3])).toBe(false);
	});

	test("aceita zero como resposta quando ele é esperado", () => {
		const generator = getGenerator("GER-ARI-007");
		let zeroExercise: ExerciseInstance | null = null;
		for (const seed of SEEDS) {
			const instance = generator.generate("inicial", {
				seed,
				sequenceIndex: 0,
			});
			if (instance.expected_answer === 0) {
				zeroExercise = instance;
				break;
			}
		}
		expect(zeroExercise).not.toBeNull();
		const instance = zeroExercise as ExerciseInstance;
		expect(isCorrectAnswer(instance, 0)).toBe(true);
		expect(isCorrectAnswer(instance, "0")).toBe(true);
		expect(isCorrectAnswer(instance, -1)).toBe(false);
		expect(isCorrectAnswer(instance, 1)).toBe(false);
	});

	test("não usa zero nem um onde os geradores proíbem", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const addition = exercise("GER-ARI-001", level, seed);
				for (const parcel of numberArrayParam(addition, "parcelas")) {
					expect(parcel).toBeGreaterThanOrEqual(1);
				}

				const subtraction = exercise("GER-ARI-002", level, seed);
				expect(numberParam(subtraction, "minuendo")).toBeGreaterThan(
					numberParam(subtraction, "subtraendo"),
				);
				expect(numberParam(subtraction, "subtraendo")).toBeGreaterThanOrEqual(
					1,
				);

				const multiplication = exercise("GER-ARI-003", level, seed);
				for (const factor of numberArrayParam(multiplication, "fatores")) {
					expect(factor).toBeGreaterThanOrEqual(2);
				}

				const division = exercise("GER-ARI-004", level, seed);
				expect(numberParam(division, "divisor")).toBeGreaterThanOrEqual(2);
				expect(numberParam(division, "quociente")).toBeGreaterThanOrEqual(1);

				const decomposition = exercise("GER-ARI-005", level, seed);
				const type = stringParam(decomposition, "tipo");
				for (const part of numberArrayParam(decomposition, "partes")) {
					expect(part).toBeGreaterThanOrEqual(
						type === "multiplicativa" ? 2 : 1,
					);
				}

				const compensation = exercise("GER-ARI-006", level, seed);
				expect(
					numberParam(compensation, "operando_esquerdo"),
				).toBeGreaterThanOrEqual(1);
				expect(
					numberParam(compensation, "operando_direito"),
				).toBeGreaterThanOrEqual(1);
				expect(
					numberParam(compensation, "distancia_base"),
				).toBeGreaterThanOrEqual(1);
				expect(numberParam(compensation, "resultado")).toBeGreaterThanOrEqual(
					0,
				);

				const combined = exercise("GER-ARI-007", level, seed);
				const evaluation = evaluateExpression(
					stringParam(combined, "expressao"),
				);
				expect(evaluation.nonNegative).toBe(true);
				expect(evaluation.exactDivisions).toBe(true);
				expect(evaluation.divisions).toBeGreaterThanOrEqual(0);
			}
		}
	});

	test("divisões exatas e restos respeitam os limites", () => {
		for (const level of LEVELS) {
			const exactness = new Set<boolean>();
			for (const seed of SEEDS) {
				const instance = exercise("GER-ARI-004", level, seed);
				const dividend = numberParam(instance, "dividendo");
				const divisor = numberParam(instance, "divisor");
				const quotient = numberParam(instance, "quociente");
				const remainder = numberParam(instance, "resto");
				exactness.add(remainder === 0);

				expect(dividend).toBe(divisor * quotient + remainder);
				expect(remainder).toBeGreaterThanOrEqual(0);
				expect(remainder).toBeLessThan(divisor);
				if (level === "superior") {
					expect(remainder).toBeLessThanOrEqual(9);
				} else {
					expect(remainder).toBe(0);
					expect(instance.answer_type).toBe("integer");
				}

				if (remainder > 0) {
					expect(instance.answer_type).toBe("term_set");
					expect(isCorrectAnswer(instance, [quotient, remainder])).toBe(true);
					expect(
						isCorrectAnswer(instance, [String(quotient), String(remainder)]),
					).toBe(true);
					expect(isCorrectAnswer(instance, [quotient, remainder + 1])).toBe(
						false,
					);
				}
			}
			if (level === "superior") {
				expect(exactness.size).toBe(2);
			} else {
				expect(exactness).toEqual(new Set([true]));
			}
		}
	});

	test("limites específicos de multiplicação, compensação e combinadas", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const multiplication = exercise("GER-ARI-003", level, seed);
				const multiplicationStructure = stringParam(
					multiplication,
					"estrutura",
				);
				const factors = numberArrayParam(multiplication, "fatores");
				expect(
					multiplicationMatchesStructure(multiplicationStructure, factors),
				).toBe(true);

				const compensation = exercise("GER-ARI-006", level, seed);
				const base = numberParam(compensation, "base");
				const distance = numberParam(compensation, "distancia_base");
				expect(distance).toBeLessThanOrEqual(Math.floor(base / 10));
				const nearValue = numberParam(compensation, "valor_original");
				expect(nearValue).toBe(
					numberParam(compensation, "valor_compensado") +
						(stringParam(compensation, "tipo_ajuste") === "positivo"
							? distance
							: -distance),
				);

				const combined = exercise("GER-ARI-007", level, seed);
				const evaluation = evaluateExpression(
					stringParam(combined, "expressao"),
				);
				expect(evaluation.value).toBe(numberParam(combined, "resultado"));
			}
		}
	});
});
