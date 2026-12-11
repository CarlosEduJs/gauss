import { isCorrectAnswer } from "../answer";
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

interface Profile {
	count: number;
	minNum: number;
	maxNum: number;
	allowMultiplication: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: { count: 3, minNum: 1, maxNum: 9, allowMultiplication: false },
	basico: { count: 3, minNum: 2, maxNum: 12, allowMultiplication: true },
	intermediario: { count: 4, minNum: 2, maxNum: 12, allowMultiplication: true },
	avancado: { count: 4, minNum: 2, maxNum: 15, allowMultiplication: true },
	superior: { count: 4, minNum: 3, maxNum: 20, allowMultiplication: true },
};

function dimensionsFor(
	level: Level,
	target: number,
	count: number,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(target),
		estrutura: clampDimension(count),
		etapas: clampDimension(count),
		reagrupamento: 3,
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: 4,
		dependencias: 3,
	};
}

function buildPuzzle(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const nums = Array.from({ length: profile.count }, () =>
		rng.int(profile.minNum, profile.maxNum),
	);
	const shuffled = rng.shuffle(nums);

	let target = 0;
	let solution = "";
	const distractors: string[] = [];

	if (profile.count === 3) {
		const [a, b, c] = shuffled as [number, number, number];
		if (profile.allowMultiplication && rng.chance(0.6)) {
			target = a * b + c;
			solution = `${a} × ${b} + ${c}`;
			distractors.push(
				`${a} + ${b} + ${c}`,
				`${a} × (${b} + ${c})`,
				`${a} + ${b} × ${c}`,
			);
		} else {
			const sumFirst = a + b;
			if (sumFirst <= c) {
				target = a + b + c;
				solution = `${a} + ${b} + ${c}`;
			} else {
				target = a + b - c;
				solution = `${a} + ${b} − ${c}`;
			}
			distractors.push(
				`${a} + ${b} + ${c + 1}`,
				`${a} × ${b} − ${c}`,
				`${a + 1} + ${b} − ${c}`,
			);
		}
	} else {
		const [a, b, c, d] = shuffled as [number, number, number, number];
		if (rng.chance(0.5)) {
			target = (a + b) * c - d;
			if (target <= 0) {
				target = (a + b) * c + d;
				solution = `(${a} + ${b}) × ${c} + ${d}`;
			} else {
				solution = `(${a} + ${b}) × ${c} − ${d}`;
			}
		} else {
			target = a * b + c * d;
			solution = `${a} × ${b} + ${c} × ${d}`;
		}
		distractors.push(
			`${a} + ${b} + ${c} + ${d}`,
			`${a} × ${b} + ${c} + ${d}`,
			`(${a} + ${b}) × (${c} + ${d})`,
		);
	}

	if (target <= 1 || target > 500) {
		return null;
	}

	const instance = makeExercise({
		generatorId: "GER-DES-004",
		skillId: "rac.relacoes-entre-operacoes",
		challengeType: "quebra_cabeca",
		level,
		parameters: {
			numeros: nums,
			alvo: target,
			solucao_exemplo: solution,
		},
		dimensions: dimensionsFor(level, target, profile.count),
		statement: `Use exatamente os números ${nums.map(formatNumber).join(", ")} com as quatro operações para chegar ao alvo ${formatNumber(target)}.`,
		answerType: "expression",
		expectedAnswer: solution,
		acceptedAnswers: [],
		distractors: ["1 + 1 + 9999"],
		explanation: `Uma combinação válida que atinge ${formatNumber(target)} é: ${solution} = ${formatNumber(target)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `des:puzzle:${nums.join(",")}:${target}`,
	});

	const validDistractors = [...new Set(distractors)]
		.filter((item) => item !== solution && !isCorrectAnswer(instance, item))
		.slice(0, 3);
	for (let extra = 1; validDistractors.length < 3; extra++) {
		const fallback = `${nums[0]} + ${nums[1]} + ${target + extra + 10}`;
		if (
			!validDistractors.includes(fallback) &&
			!isCorrectAnswer(instance, fallback)
		) {
			validDistractors.push(fallback);
		}
	}
	instance.distractors = validDistractors;
	return instance;
}

export const challengePuzzleGenerator: Generator = {
	id: "GER-DES-004",
	skillId: "rac.relacoes-entre-operacoes",
	name: "Quebra-cabeça numérico",
	generate(level, options) {
		return runGeneration("GER-DES-004", level, options, buildPuzzle);
	},
};
