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

type UnknownStructure =
	| "a_mais_x"
	| "a_menos_x"
	| "x_menos_a"
	| "a_vezes_x"
	| "x_div_a"
	| "ax_mais_b"
	| "ax_menos_b";

interface Profile {
	structures: readonly UnknownStructure[];
	minX: number;
	maxX: number;
	minOp: number;
	maxOp: number;
	maxValue: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		structures: ["a_mais_x", "a_menos_x", "x_menos_a"],
		minX: 2,
		maxX: 20,
		minOp: 2,
		maxOp: 25,
		maxValue: 45,
	},
	basico: {
		structures: ["a_mais_x", "a_menos_x", "a_vezes_x", "x_div_a"],
		minX: 2,
		maxX: 25,
		minOp: 2,
		maxOp: 12,
		maxValue: 120,
	},
	intermediario: {
		structures: ["a_vezes_x", "x_div_a", "ax_mais_b"],
		minX: 3,
		maxX: 30,
		minOp: 2,
		maxOp: 15,
		maxValue: 300,
	},
	avancado: {
		structures: ["ax_mais_b", "ax_menos_b", "x_div_a"],
		minX: 4,
		maxX: 50,
		minOp: 3,
		maxOp: 20,
		maxValue: 800,
	},
	superior: {
		structures: ["ax_mais_b", "ax_menos_b"],
		minX: 5,
		maxX: 100,
		minOp: 4,
		maxOp: 30,
		maxValue: 2000,
	},
};

function dimensionsFor(
	level: Level,
	structure: UnknownStructure,
	maxVal: number,
): DifficultyDimensions {
	const twoStep = structure === "ax_mais_b" || structure === "ax_menos_b";
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(twoStep ? 4 : 2),
		etapas: clampDimension(twoStep ? 3 : 2),
		reagrupamento: clampDimension(twoStep ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(twoStep ? 3 : 2),
		dependencias: clampDimension(twoStep ? 3 : 2),
	};
}

function buildUnknownTerm(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const structure = rng.pick(profile.structures);

	let a = rng.int(profile.minOp, profile.maxOp);
	let b = 0;
	let x = rng.int(profile.minX, profile.maxX);
	let c = 0;
	let equation = "";
	let inverseStep = "";
	const extraDistractors: number[] = [];

	switch (structure) {
		case "a_mais_x":
			c = a + x;
			equation = `${formatNumber(a)} + ? = ${formatNumber(c)}`;
			inverseStep = `${formatNumber(c)} − ${formatNumber(a)}`;
			extraDistractors.push(c + a);
			break;
		case "a_menos_x":
			c = rng.int(1, profile.maxOp);
			a = c + x;
			equation = `${formatNumber(a)} − ? = ${formatNumber(c)}`;
			inverseStep = `${formatNumber(a)} − ${formatNumber(c)}`;
			extraDistractors.push(a + c);
			break;
		case "x_menos_a":
			c = rng.int(1, profile.maxOp);
			x = a + c;
			equation = `? − ${formatNumber(a)} = ${formatNumber(c)}`;
			inverseStep = `${formatNumber(c)} + ${formatNumber(a)}`;
			extraDistractors.push(Math.max(1, a - c));
			break;
		case "a_vezes_x":
			c = a * x;
			equation = `${formatNumber(a)} × ? = ${formatNumber(c)}`;
			inverseStep = `${formatNumber(c)} ÷ ${formatNumber(a)}`;
			extraDistractors.push(c - a, a);
			break;
		case "x_div_a": {
			const quotient = rng.int(2, profile.maxOp);
			x = a * quotient;
			c = quotient;
			equation = `? ÷ ${formatNumber(a)} = ${formatNumber(c)}`;
			inverseStep = `${formatNumber(c)} × ${formatNumber(a)}`;
			extraDistractors.push(a + c, Math.max(1, Math.round(a / c)));
			break;
		}
		case "ax_mais_b":
			b = rng.int(2, profile.maxOp);
			c = a * x + b;
			equation = `${formatNumber(a)} × ? + ${formatNumber(b)} = ${formatNumber(c)}`;
			inverseStep = `(${formatNumber(c)} − ${formatNumber(b)}) ÷ ${formatNumber(a)}`;
			extraDistractors.push(Math.round((c + b) / a), x + b);
			break;
		case "ax_menos_b":
			b = rng.int(2, Math.min(profile.maxOp, a * x - 1));
			c = a * x - b;
			equation = `${formatNumber(a)} × ? − ${formatNumber(b)} = ${formatNumber(c)}`;
			inverseStep = `(${formatNumber(c)} + ${formatNumber(b)}) ÷ ${formatNumber(a)}`;
			extraDistractors.push(Math.max(1, Math.round((c - b) / a)), x - b);
			break;
	}

	const maxObserved = Math.max(a, b, c, x);
	if (x < 1 || c < 1 || maxObserved > profile.maxValue) {
		return null;
	}

	const candidates = [x + 1, x - 1, x + a, x - a, ...extraDistractors];

	return makeExercise({
		generatorId: "GER-RAC-003",
		skillId: "rac.termos-desconhecidos",
		level,
		parameters: {
			estrutura: structure,
			a,
			b,
			c,
			resultado: x,
			max_valor: profile.maxValue,
		},
		dimensions: dimensionsFor(level, structure, maxObserved),
		statement: `Qual número substitui o ? na igualdade: ${equation}?`,
		answerType: "integer",
		expectedAnswer: x,
		acceptedAnswers: [],
		distractors: integerDistractorsFromCandidates(x, candidates, rng, 3, 1),
		explanation: `Aplicando a operação inversa na igualdade ${equation}, temos ${inverseStep} = ${formatNumber(x)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `rac:incog:${structure}:${a}:${b}:${x}`,
	});
}

export const reasoningUnknownTermsGenerator: Generator = {
	id: "GER-RAC-003",
	skillId: "rac.termos-desconhecidos",
	name: "Termos desconhecidos",
	generate(level, options) {
		return runGeneration("GER-RAC-003", level, options, buildUnknownTerm);
	},
};
