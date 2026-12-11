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
import { integerDistractorsFromCandidates } from "./fraction-shared";

type OperationRelationType =
	| "inversa_adicao"
	| "inversa_multiplicacao"
	| "fator_mais_um"
	| "fator_menos_um"
	| "ajuste_soma";

interface Profile {
	types: readonly OperationRelationType[];
	minOp: number;
	maxOp: number;
	maxResult: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["inversa_adicao", "ajuste_soma"],
		minOp: 3,
		maxOp: 25,
		maxResult: 60,
	},
	basico: {
		types: ["inversa_adicao", "inversa_multiplicacao", "ajuste_soma"],
		minOp: 4,
		maxOp: 30,
		maxResult: 200,
	},
	intermediario: {
		types: ["inversa_multiplicacao", "fator_mais_um", "fator_menos_um"],
		minOp: 6,
		maxOp: 40,
		maxResult: 800,
	},
	avancado: {
		types: ["fator_mais_um", "fator_menos_um", "ajuste_soma"],
		minOp: 12,
		maxOp: 80,
		maxResult: 3000,
	},
	superior: {
		types: ["fator_mais_um", "fator_menos_um", "inversa_multiplicacao"],
		minOp: 15,
		maxOp: 150,
		maxResult: 10000,
	},
};

function dimensionsFor(
	level: Level,
	type: OperationRelationType,
	maxVal: number,
): DifficultyDimensions {
	const structureByType: Record<OperationRelationType, number> = {
		inversa_adicao: 2,
		ajuste_soma: 2,
		inversa_multiplicacao: 3,
		fator_mais_um: 4,
		fator_menos_um: 4,
	};
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(structureByType[type]),
		etapas: 2,
		reagrupamento: clampDimension(
			type === "fator_mais_um" || type === "fator_menos_um" ? 3 : 2,
		),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(
			type === "fator_mais_um" || type === "fator_menos_um" ? 4 : 3,
		),
		dependencias: 3,
	};
}

function buildOperationRelation(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);

	const a = rng.int(profile.minOp, profile.maxOp);
	const b = rng.int(profile.minOp, profile.maxOp);
	if (a === b) {
		return null;
	}

	let baseResult = 0;
	let result = 0;
	let baseEq = "";
	let derivedExpr = "";
	let deductionStep = "";
	const extraDistractors: number[] = [];

	switch (type) {
		case "inversa_adicao": {
			baseResult = a + b;
			result = a;
			baseEq = `${formatNumber(a)} + ${formatNumber(b)} = ${formatNumber(baseResult)}`;
			derivedExpr = `${formatNumber(baseResult)} − ${formatNumber(b)}`;
			deductionStep = `${formatNumber(baseResult)} − ${formatNumber(b)}`;
			extraDistractors.push(b, baseResult + b);
			break;
		}
		case "inversa_multiplicacao": {
			baseResult = a * b;
			result = a;
			baseEq = `${formatNumber(a)} × ${formatNumber(b)} = ${formatNumber(baseResult)}`;
			derivedExpr = `${formatNumber(baseResult)} ÷ ${formatNumber(b)}`;
			deductionStep = `${formatNumber(baseResult)} ÷ ${formatNumber(b)}`;
			extraDistractors.push(b, a + 1, Math.max(1, a - 1));
			break;
		}
		case "fator_mais_um": {
			baseResult = a * b;
			result = baseResult + a;
			baseEq = `${formatNumber(a)} × ${formatNumber(b)} = ${formatNumber(baseResult)}`;
			derivedExpr = `${formatNumber(a)} × ${formatNumber(b + 1)}`;
			deductionStep = `${formatNumber(baseResult)} + ${formatNumber(a)}`;
			extraDistractors.push(baseResult + 1, baseResult + b, baseResult + a + 1);
			break;
		}
		case "fator_menos_um": {
			baseResult = a * b;
			result = baseResult - a;
			baseEq = `${formatNumber(a)} × ${formatNumber(b)} = ${formatNumber(baseResult)}`;
			derivedExpr = `${formatNumber(a)} × ${formatNumber(b - 1)}`;
			deductionStep = `${formatNumber(baseResult)} − ${formatNumber(a)}`;
			extraDistractors.push(
				Math.max(1, baseResult - 1),
				Math.max(1, baseResult - b),
				baseResult + a,
			);
			break;
		}
		case "ajuste_soma": {
			const k = rng.int(2, 10);
			baseResult = a + b;
			result = baseResult + k;
			baseEq = `${formatNumber(a)} + ${formatNumber(b)} = ${formatNumber(baseResult)}`;
			derivedExpr = `${formatNumber(a + k)} + ${formatNumber(b)}`;
			deductionStep = `${formatNumber(baseResult)} + ${formatNumber(k)}`;
			extraDistractors.push(
				Math.max(1, baseResult - k),
				baseResult + 1,
				baseResult + 2 * k,
			);
			break;
		}
	}

	if (
		baseResult < 1 ||
		result < 1 ||
		baseResult > profile.maxResult ||
		result > profile.maxResult
	) {
		return null;
	}

	const candidates = [result + 1, result - 1, ...extraDistractors];

	return makeExercise({
		generatorId: "GER-RAC-005",
		skillId: "rac.relacoes-entre-operacoes",
		level,
		parameters: {
			tipo_relacao: type,
			a,
			b,
			base_resultado: baseResult,
			resultado: result,
			max_resultado: profile.maxResult,
		},
		dimensions: dimensionsFor(level, type, Math.max(baseResult, result)),
		statement: `Sabendo que ${baseEq}, quanto é ${derivedExpr}?`,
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
		explanation: `Como ${baseEq}, podemos usar essa relação diretamente: ${deductionStep} = ${formatNumber(result)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `rac:rel:${type}:${a}:${b}`,
	});
}

export const reasoningOperationRelationsGenerator: Generator = {
	id: "GER-RAC-005",
	skillId: "rac.relacoes-entre-operacoes",
	name: "Relações entre operações",
	generate(level, options) {
		return runGeneration("GER-RAC-005", level, options, buildOperationRelation);
	},
};
