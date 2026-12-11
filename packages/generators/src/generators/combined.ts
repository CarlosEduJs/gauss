import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import type { Level } from "../levels";
import { formatNumber } from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { numericDistractors } from "./shared";

interface TemplateResult {
	expression: string;
	result: number;
	intermediates: readonly number[];
	numOperacoes: number;
	numOperandos: number;
}

type Template = (rng: Rng) => TemplateResult | null;

interface Profile {
	maxIntermediario: number;
	maxResultado: number;
	prioridade: boolean;
	agrupamento: "nenhum" | "um_nivel" | "aninhado";
	tipos: readonly string[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		maxIntermediario: 20,
		maxResultado: 20,
		prioridade: false,
		agrupamento: "nenhum",
		tipos: ["+", "−"],
	},
	basico: {
		maxIntermediario: 50,
		maxResultado: 50,
		prioridade: true,
		agrupamento: "nenhum",
		tipos: ["+", "−", "×"],
	},
	intermediario: {
		maxIntermediario: 100,
		maxResultado: 100,
		prioridade: true,
		agrupamento: "nenhum",
		tipos: ["+", "−", "×", "÷"],
	},
	avancado: {
		maxIntermediario: 1000,
		maxResultado: 1000,
		prioridade: true,
		agrupamento: "um_nivel",
		tipos: ["+", "−", "×", "÷"],
	},
	superior: {
		maxIntermediario: 10000,
		maxResultado: 10000,
		prioridade: true,
		agrupamento: "um_nivel",
		tipos: ["+", "−", "×", "÷"],
	},
};

const inicialTemplates: readonly Template[] = [
	(rng) => {
		const a = rng.int(1, 10);
		const b = rng.int(1, 20 - a);
		const partial = a + b;
		const c = rng.int(1, partial);
		return {
			expression: `${a} + ${b} − ${c}`,
			result: partial - c,
			intermediates: [partial],
			numOperacoes: 2,
			numOperandos: 3,
		};
	},
	(rng) => {
		const a = rng.int(2, 20);
		const b = rng.int(1, a - 1);
		const partial = a - b;
		const c = rng.int(1, 20 - partial);
		return {
			expression: `${a} − ${b} + ${c}`,
			result: partial + c,
			intermediates: [partial],
			numOperacoes: 2,
			numOperandos: 3,
		};
	},
	(rng) => {
		const a = rng.int(1, 9);
		const b = rng.int(1, Math.min(9, 19 - a));
		const partial = a + b;
		const c = rng.int(1, 20 - partial);
		return {
			expression: `${a} + ${b} + ${c}`,
			result: partial + c,
			intermediates: [partial],
			numOperacoes: 2,
			numOperandos: 3,
		};
	},
];

const basicoTemplates: readonly Template[] = [
	(rng) => {
		const a = rng.int(2, 7);
		const maxB = Math.min(7, Math.floor(50 / a));
		if (maxB < 2) {
			return null;
		}
		const b = rng.int(2, maxB);
		const partial = a * b;
		const c = rng.int(1, 50 - partial);
		return {
			expression: `${a} × ${b} + ${c}`,
			result: partial + c,
			intermediates: [partial],
			numOperacoes: 2,
			numOperandos: 3,
		};
	},
	(rng) => {
		const a = rng.int(2, 7);
		const maxB = Math.min(7, Math.floor(49 / a));
		if (maxB < 2) {
			return null;
		}
		const b = rng.int(2, maxB);
		const partial = a * b;
		const c = rng.int(1, partial);
		return {
			expression: `${a} × ${b} − ${c}`,
			result: partial - c,
			intermediates: [partial],
			numOperacoes: 2,
			numOperandos: 3,
		};
	},
	(rng) => {
		const a = rng.int(2, 7);
		const maxB = Math.min(7, Math.floor(49 / a));
		if (maxB < 2) {
			return null;
		}
		const b = rng.int(2, maxB);
		const partial = a * b;
		const c = rng.int(partial, 50);
		return {
			expression: `${c} − ${a} × ${b}`,
			result: c - partial,
			intermediates: [partial],
			numOperacoes: 2,
			numOperandos: 3,
		};
	},
];

const intermediarioTemplates: readonly Template[] = [
	(rng) => {
		const b = rng.int(2, 9);
		const quotient = rng.int(1, 50);
		const a = b * quotient;
		const c = rng.int(2, 9);
		const maxD = Math.min(9, Math.floor((100 - quotient) / c));
		if (maxD < 2) {
			return null;
		}
		const d = rng.int(2, maxD);
		const partial = c * d;
		return {
			expression: `${a} ÷ ${b} + ${c} × ${d}`,
			result: quotient + partial,
			intermediates: [quotient, partial],
			numOperacoes: 3,
			numOperandos: 4,
		};
	},
	(rng) => {
		const a = rng.int(2, 9);
		const maxB = Math.min(9, Math.floor(100 / a));
		if (maxB < 2) {
			return null;
		}
		const b = rng.int(2, maxB);
		const partial = a * b;
		const c = rng.int(1, partial);
		const diff = partial - c;
		const d = rng.int(1, 100 - diff);
		return {
			expression: `${a} × ${b} − ${c} + ${d}`,
			result: diff + d,
			intermediates: [partial, diff],
			numOperacoes: 3,
			numOperandos: 4,
		};
	},
	(rng) => {
		const c = rng.int(2, 9);
		const quotient = rng.int(1, 50);
		const b = c * quotient;
		const a = rng.int(1, 50);
		const partial = a + quotient;
		const d = rng.int(1, partial);
		return {
			expression: `${a} + ${b} ÷ ${c} − ${d}`,
			result: partial - d,
			intermediates: [quotient, partial],
			numOperacoes: 3,
			numOperandos: 4,
		};
	},
	(rng) => {
		const a = rng.int(2, 9);
		const maxB = Math.min(9, Math.floor(100 / a));
		if (maxB < 2) {
			return null;
		}
		const b = rng.int(2, maxB);
		const partial = a * b;
		const d = rng.int(2, 9);
		const maxQ = Math.floor((100 - partial) / d);
		if (maxQ < 1) {
			return null;
		}
		const quotient = rng.int(1, maxQ);
		const c = d * quotient;
		return {
			expression: `${a} × ${b} + ${c} ÷ ${d}`,
			result: partial + quotient,
			intermediates: [partial, quotient],
			numOperacoes: 3,
			numOperandos: 4,
		};
	},
];

const avancadoTemplates: readonly Template[] = [
	(rng) => {
		const c = rng.int(2, 9);
		const quotient = rng.int(1, 100);
		const total = c * quotient;
		const a = rng.int(1, total - 1);
		const b = total - a;
		const d = rng.int(1, 1000 - quotient);
		return {
			expression: `(${a} + ${b}) ÷ ${c} + ${d}`,
			result: quotient + d,
			intermediates: [total, quotient],
			numOperacoes: 3,
			numOperandos: 4,
		};
	},
	(rng) => {
		const b = rng.int(2, 20);
		const c = rng.int(1, b - 1);
		const diff = b - c;
		const d = rng.int(2, 9);
		const e = rng.int(2, 9);
		const partial2 = d * e;
		const maxA = Math.min(20, Math.floor((1000 - partial2) / diff));
		if (maxA < 2) {
			return null;
		}
		const a = rng.int(2, maxA);
		const partial1 = a * diff;
		return {
			expression: `${a} × (${b} − ${c}) + ${d} × ${e}`,
			result: partial1 + partial2,
			intermediates: [diff, partial1, partial2],
			numOperacoes: 4,
			numOperandos: 5,
		};
	},
	(rng) => {
		const c = rng.int(2, 20);
		const d = rng.int(1, c - 1);
		const diff = c - d;
		const maxB = Math.min(9, Math.floor(1000 / diff));
		if (maxB < 2) {
			return null;
		}
		const b = rng.int(2, maxB);
		const partial = b * diff;
		const a = rng.int(1, 1000 - partial);
		return {
			expression: `${a} + ${b} × (${c} − ${d})`,
			result: a + partial,
			intermediates: [diff, partial],
			numOperacoes: 3,
			numOperandos: 4,
		};
	},
];

const superiorTemplates: readonly Template[] = [
	(rng) => {
		const b = rng.int(2, 9);
		const firstQuotient = rng.int(1, 50);
		const a = b * firstQuotient;
		const c = rng.int(1, 50);
		const sum = firstQuotient + c;
		const maxD = Math.min(9, Math.floor(10000 / sum));
		if (maxD < 2) {
			return null;
		}
		const d = rng.int(2, maxD);
		const partial = sum * d;
		const f = rng.int(2, 9);
		const secondQuotient = rng.int(1, Math.min(50, partial));
		const e = f * secondQuotient;
		return {
			expression: `(${a} ÷ ${b} + ${c}) × ${d} − ${e} ÷ ${f}`,
			result: partial - secondQuotient,
			intermediates: [firstQuotient, sum, partial, secondQuotient],
			numOperacoes: 5,
			numOperandos: 6,
		};
	},
	(rng) => {
		const c = rng.int(2, 9);
		const quotient = rng.int(1, 50);
		const b = c * quotient;
		const a = rng.int(1, 100);
		const sum = a + quotient;
		const maxD = Math.min(9, Math.floor(10000 / sum));
		if (maxD < 2) {
			return null;
		}
		const d = rng.int(2, maxD);
		const partial = sum * d;
		const e = rng.int(1, partial);
		const diff = partial - e;
		const f = rng.int(1, 10000 - diff);
		return {
			expression: `(${a} + ${b} ÷ ${c}) × ${d} − ${e} + ${f}`,
			result: diff + f,
			intermediates: [quotient, sum, partial, diff],
			numOperacoes: 5,
			numOperandos: 6,
		};
	},
	(rng) => {
		const b = rng.int(2, 20);
		const c = rng.int(2, 20);
		const sum = b + c;
		const maxA = Math.min(9, Math.floor(10000 / sum));
		if (maxA < 2) {
			return null;
		}
		const a = rng.int(2, maxA);
		const partial = a * sum;
		const e = rng.int(2, 9);
		const quotient = rng.int(1, Math.min(50, partial));
		const d = e * quotient;
		const diff = partial - quotient;
		const f = rng.int(1, 10000 - diff);
		return {
			expression: `${a} × (${b} + ${c}) − ${d} ÷ ${e} + ${f}`,
			result: diff + f,
			intermediates: [sum, partial, quotient, diff],
			numOperacoes: 5,
			numOperandos: 6,
		};
	},
	(rng) => {
		const a = rng.int(2, 30);
		const b = rng.int(1, a - 1);
		const diff = a - b;
		const maxC = Math.min(9, Math.floor(10000 / diff));
		if (maxC < 2) {
			return null;
		}
		const c = rng.int(2, maxC);
		const partial = diff * c;
		const e = rng.int(2, 9);
		const maxQ = Math.floor((10000 - partial) / e);
		if (maxQ < 1) {
			return null;
		}
		const quotient = rng.int(1, Math.min(50, maxQ));
		const d = e * quotient;
		return {
			expression: `(${a} − ${b}) × ${c} + ${d} ÷ ${e}`,
			result: partial + quotient,
			intermediates: [diff, partial, quotient],
			numOperacoes: 4,
			numOperandos: 5,
		};
	},
];

const TEMPLATES: Record<Level, readonly Template[]> = {
	inicial: inicialTemplates,
	basico: basicoTemplates,
	intermediario: intermediarioTemplates,
	avancado: avancadoTemplates,
	superior: superiorTemplates,
};

function buildCombined(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const template = rng.pick(TEMPLATES[level]);
	const candidate = template(rng);

	if (candidate === null) {
		return null;
	}

	if (
		candidate.result < 0 ||
		candidate.result > profile.maxResultado ||
		candidate.intermediates.some(
			(value) => value < 0 || value > profile.maxIntermediario,
		)
	) {
		return null;
	}

	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(profile.maxResultado),
		estrutura: clampDimension(candidate.numOperacoes),
		etapas: clampDimension(candidate.numOperacoes),
		reagrupamento: 1,
		familiaridade: clampDimension(profile.agrupamento === "nenhum" ? 2 : 3),
		flexibilidade: clampDimension(candidate.numOperacoes >= 4 ? 4 : 3),
		dependencias: clampDimension(candidate.numOperacoes >= 4 ? 4 : 3),
	};

	return makeExercise({
		generatorId: "GER-ARI-007",
		skillId: "ari.operacoes-combinadas",
		level,
		parameters: {
			num_operacoes: candidate.numOperacoes,
			num_operandos: candidate.numOperandos,
			tipos_operacao: profile.tipos,
			prioridade: profile.prioridade,
			agrupamento: profile.agrupamento,
			max_intermediario: profile.maxIntermediario,
			max_resultado: profile.maxResultado,
			permite_negativo: false,
			expressao: candidate.expression,
			resultados_intermediarios: candidate.intermediates,
			resultado: candidate.result,
		},
		dimensions,
		statement: `Resolva a expressão: ${candidate.expression}.`,
		answerType: "integer",
		expectedAnswer: candidate.result,
		distractors: numericDistractors(
			candidate.result,
			rng,
			[1, -1, 10, -10, 2, -2],
		),
		explanation: buildExplanation(
			candidate.expression,
			candidate.result,
			profile.prioridade,
		),
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `combinadas:${candidate.expression}`,
	});
}

function buildExplanation(
	expression: string,
	result: number,
	prioridade: boolean,
): string {
	if (!prioridade) {
		return `Resolva da esquerda para a direita: ${expression} = ${formatNumber(result)}.`;
	}
	return `Siga a ordem das operações: multiplicações e divisões antes de adições e subtrações. Assim, ${expression} = ${formatNumber(result)}.`;
}

export const combinedGenerator: Generator = {
	id: "GER-ARI-007",
	skillId: "ari.operacoes-combinadas",
	name: "Operações combinadas",
	generate(level, options) {
		return runGeneration("GER-ARI-007", level, options, buildCombined);
	},
};
