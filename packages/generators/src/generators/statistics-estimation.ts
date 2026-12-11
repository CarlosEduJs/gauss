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

type EstimationOperation = "soma" | "subtracao" | "multiplicacao" | "divisao";

interface Profile {
	operations: readonly EstimationOperation[];
	minOp: number;
	maxOp: number;
	roundSteps: readonly number[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		operations: ["soma", "subtracao"],
		minOp: 18,
		maxOp: 98,
		roundSteps: [10],
	},
	basico: {
		operations: ["soma", "subtracao", "multiplicacao"],
		minOp: 12,
		maxOp: 290,
		roundSteps: [10, 50, 100],
	},
	intermediario: {
		operations: ["soma", "multiplicacao", "divisao"],
		minOp: 18,
		maxOp: 980,
		roundSteps: [100],
	},
	avancado: {
		operations: ["multiplicacao", "divisao"],
		minOp: 24,
		maxOp: 2900,
		roundSteps: [100, 500, 1000],
	},
	superior: {
		operations: ["multiplicacao", "divisao"],
		minOp: 45,
		maxOp: 9800,
		roundSteps: [500, 1000],
	},
};

function dimensionsFor(
	level: Level,
	op: EstimationOperation,
	maxVal: number,
): DifficultyDimensions {
	const structureByOp: Record<EstimationOperation, number> = {
		soma: 1,
		subtracao: 2,
		multiplicacao: 3,
		divisao: 4,
	};
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(structureByOp[op]),
		etapas: clampDimension(op === "multiplicacao" || op === "divisao" ? 3 : 2),
		reagrupamento: clampDimension(
			op === "multiplicacao" || op === "divisao" ? 3 : 2,
		),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(op === "divisao" ? 4 : 3),
		dependencias: 2,
	};
}

function buildEstimation(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const op = rng.pick(profile.operations);
	const step = rng.pick(profile.roundSteps);

	let a = 0;
	let b = 0;
	let exact = 0;
	let expr = "";
	let approxText = "";

	if (op === "soma") {
		a = rng.int(profile.minOp, profile.maxOp);
		b = rng.int(profile.minOp, profile.maxOp);
		exact = a + b;
		expr = `${formatNumber(a)} + ${formatNumber(b)}`;
		approxText = `${formatNumber(Math.round(a / 10) * 10)} + ${formatNumber(Math.round(b / 10) * 10)}`;
	} else if (op === "subtracao") {
		b = rng.int(profile.minOp, Math.floor(profile.maxOp * 0.6));
		a = rng.int(b + 15, profile.maxOp);
		exact = a - b;
		expr = `${formatNumber(a)} − ${formatNumber(b)}`;
		approxText = `${formatNumber(Math.round(a / 10) * 10)} − ${formatNumber(Math.round(b / 10) * 10)}`;
	} else if (op === "multiplicacao") {
		const maxMultA = Math.min(profile.maxOp, 450);
		const maxMultB = Math.min(profile.maxOp, 98);
		a = rng.int(Math.max(12, profile.minOp), Math.max(25, maxMultA));
		b = rng.int(11, Math.max(19, maxMultB));
		exact = a * b;
		expr = `${formatNumber(a)} × ${formatNumber(b)}`;
		approxText = `${formatNumber(Math.round(a / 10) * 10)} × ${formatNumber(Math.round(b / 10) * 10)}`;
	} else {
		b = rng.int(11, Math.min(95, profile.maxOp));
		const q = rng.int(
			12,
			Math.min(180, Math.max(25, Math.floor(profile.maxOp / 10))),
		);
		a = b * q + rng.int(-Math.floor(b / 3), Math.floor(b / 3));
		if (a <= b) {
			return null;
		}
		exact = a / b;
		expr = `${formatNumber(a)} ÷ ${formatNumber(b)}`;
		approxText = `${formatNumber(Math.round(a / 10) * 10)} ÷ ${formatNumber(Math.round(b / 10) * 10)}`;
	}

	const estimate = Math.round(exact / step) * step;
	if (estimate < step) {
		return null;
	}
	const distToBest = Math.abs(exact - estimate);

	const rawDistractors = [
		estimate * 10,
		Math.round(estimate / 10),
		estimate + step * 3,
		estimate - step * 3,
		estimate + step * 5,
		estimate - step * 5,
		estimate + step * 2,
		estimate - step * 2,
	];

	const distractors: number[] = [];
	for (const candidate of rng.shuffle(rawDistractors)) {
		if (
			!Number.isInteger(candidate) ||
			candidate <= 0 ||
			candidate === estimate ||
			distractors.includes(candidate)
		) {
			continue;
		}
		const dist = Math.abs(exact - candidate);
		// Ensure unique, unambiguous closest option
		if (dist > distToBest * 2.5) {
			distractors.push(candidate);
			if (distractors.length === 3) {
				break;
			}
		}
	}
	if (distractors.length !== 3) {
		return null;
	}

	const options = rng.shuffle([estimate, ...distractors]);

	return makeExercise({
		generatorId: "GER-EST-005",
		skillId: "est.estimativas",
		level,
		parameters: {
			operacao: op,
			a,
			b,
			valor_exato: Number(exact.toFixed(2)),
			estimativa: estimate,
			opcoes: options,
			max_operando: profile.maxOp,
		},
		dimensions: dimensionsFor(level, op, Math.max(a, b, estimate)),
		statement: `Qual é a melhor estimativa para ${expr}: ${options.map(formatNumber).join(", ")}?`,
		answerType: "integer",
		expectedAnswer: estimate,
		acceptedAnswers: [],
		distractors,
		explanation: `Arredondando os valores para facilitar o cálculo mental (${approxText}), obtemos ${formatNumber(estimate)} como a melhor estimativa (o valor exato é próximo de ${formatNumber(Math.round(exact))}).`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `est:est:${op}:${a}:${b}`,
	});
}

export const statisticsEstimationGenerator: Generator = {
	id: "GER-EST-005",
	skillId: "est.estimativas",
	name: "Estimativas",
	generate(level, options) {
		return runGeneration("GER-EST-005", level, options, buildEstimation);
	},
};
