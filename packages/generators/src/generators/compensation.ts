import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import type { Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { numericDistractors } from "./shared";

type Operacao = "adicao" | "subtracao" | "multiplicacao";

interface Profile {
	operacoes: readonly Operacao[];
	bases: readonly number[];
	maxDistanciaBase: number;
	maxEtapas: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		operacoes: ["adicao", "subtracao"],
		bases: [10, 20],
		maxDistanciaBase: 1,
		maxEtapas: 2,
	},
	basico: {
		operacoes: ["adicao", "subtracao"],
		bases: [50, 100],
		maxDistanciaBase: 3,
		maxEtapas: 3,
	},
	intermediario: {
		operacoes: ["adicao", "subtracao"],
		bases: [50, 100, 200],
		maxDistanciaBase: 5,
		maxEtapas: 4,
	},
	avancado: {
		operacoes: ["multiplicacao"],
		bases: [100],
		maxDistanciaBase: 2,
		maxEtapas: 4,
	},
	superior: {
		operacoes: ["adicao", "subtracao", "multiplicacao"],
		bases: [100, 1000],
		maxDistanciaBase: 10,
		maxEtapas: 5,
	},
};

const SYMBOLS: Record<Operacao, string> = {
	adicao: "+",
	subtracao: "−",
	multiplicacao: "×",
};

function signed(value: number): string {
	return value >= 0
		? `+ ${formatNumber(value)}`
		: `− ${formatNumber(Math.abs(value))}`;
}

function buildCompensation(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const operation = rng.pick(profile.operacoes);
	const base = rng.pick(profile.bases);
	const maxDistance = Math.min(profile.maxDistanciaBase, Math.floor(base / 10));

	if (maxDistance < 1) {
		return null;
	}

	const distance = rng.int(1, maxDistance);
	const delta = distance * rng.pick([1, -1]);
	const nearValue = base + delta;

	if (nearValue < 1) {
		return null;
	}

	let left: number;
	let right: number;
	let nearSide: "left" | "right";
	let result: number;

	if (operation === "multiplicacao") {
		nearSide = "left";
		left = nearValue;
		right = rng.int(2, 99);
		result = left * right;
	} else {
		nearSide = rng.chance(0.5) ? "left" : "right";
		if (operation === "adicao") {
			const other = rng.int(1, Math.max(1, base));
			left = nearSide === "left" ? nearValue : other;
			right = nearSide === "left" ? other : nearValue;
			result = left + right;
		} else if (nearSide === "left") {
			left = nearValue;
			right = rng.int(1, Math.max(1, nearValue - 1));
			result = left - right;
		} else {
			right = nearValue;
			left = nearValue + rng.int(1, Math.max(1, base));
			result = left - right;
		}
	}

	if (result < 0) {
		return null;
	}

	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(Math.max(left, right, result)),
		estrutura: 4,
		etapas:
			level === "superior"
				? clampDimension(profile.maxEtapas)
				: clampDimension(operation === "multiplicacao" ? 3 : 2),
		reagrupamento: 1,
		familiaridade: clampDimension(base >= 100 ? 3 : 2),
		flexibilidade: 4,
		dependencias: clampDimension(
			operation === "multiplicacao" ? 3 : 2 + (level === "superior" ? 1 : 0),
		),
	};

	const expression = `${formatNumber(left)} ${SYMBOLS[operation]} ${formatNumber(right)}`;
	const offsets = [1, -1, 10, -10, distance, -distance];

	return makeExercise({
		generatorId: "GER-ARI-006",
		skillId: "ari.compensacao",
		level,
		parameters: {
			operacao: operation,
			base,
			distancia_base: distance,
			tipo_ajuste: delta > 0 ? "positivo" : "negativo",
			qtd_ajustes: 1,
			max_etapas: profile.maxEtapas,
			valor_original: nearValue,
			valor_compensado: base,
			valor_near_lado: nearSide,
			operando_esquerdo: left,
			operando_direito: right,
			resultado: result,
		},
		dimensions,
		statement: `Calcule usando compensação: ${expression}.`,
		answerType: "integer",
		expectedAnswer: result,
		distractors: numericDistractors(result, rng, offsets),
		explanation: buildExplanation(
			operation,
			base,
			delta,
			left,
			right,
			nearSide,
			result,
		),
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `compensacao:${left}${SYMBOLS[operation]}${right}`,
	});
}

function buildExplanation(
	operation: Operacao,
	base: number,
	delta: number,
	left: number,
	right: number,
	nearSide: "left" | "right",
	result: number,
): string {
	const baseText = `${formatNumber(base)} ${signed(delta)}`;

	if (operation === "multiplicacao") {
		const other = nearSide === "left" ? right : left;
		const productDelta = delta * other;
		return `(${baseText}) × ${formatNumber(other)} = ${formatNumber(base * other)} ${signed(productDelta)} = ${formatNumber(result)}.`;
	}

	if (operation === "adicao") {
		if (nearSide === "left") {
			const other = right;
			return `(${baseText}) + ${formatNumber(other)} = ${formatNumber(base)} + ${formatNumber(other + delta)} = ${formatNumber(result)}.`;
		}
		const other = left;
		return `${formatNumber(other)} + (${baseText}) = ${formatNumber(base)} + ${formatNumber(other + delta)} = ${formatNumber(result)}.`;
	}

	if (nearSide === "right") {
		const partial = left - base;
		return `${formatNumber(left)} − (${baseText}) = ${formatNumber(left)} − ${formatNumber(base)} ${signed(-delta)} = ${formatNumber(partial)} ${signed(-delta)} = ${formatNumber(result)}.`;
	}
	const partial = base - right;
	return `(${baseText}) − ${formatNumber(right)} = ${formatNumber(base)} − ${formatNumber(right)} ${signed(delta)} = ${formatNumber(partial)} ${signed(delta)} = ${formatNumber(result)}.`;
}

export const compensationGenerator: Generator = {
	id: "GER-ARI-006",
	skillId: "ari.compensacao",
	name: "Compensação",
	generate(level, options) {
		return runGeneration("GER-ARI-006", level, options, buildCompensation);
	},
};
