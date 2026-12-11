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
	minOp: number;
	maxOp: number;
	allowMultiplication: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: { minOp: 5, maxOp: 30, allowMultiplication: false },
	basico: { minOp: 8, maxOp: 60, allowMultiplication: true },
	intermediario: { minOp: 12, maxOp: 150, allowMultiplication: true },
	avancado: { minOp: 18, maxOp: 400, allowMultiplication: true },
	superior: { minOp: 25, maxOp: 900, allowMultiplication: true },
};

function dimensionsFor(
	level: Level,
	maxVal: number,
	usesMult: boolean,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(usesMult ? 3 : 2),
		etapas: 2,
		reagrupamento: 2,
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: 3,
		dependencias: 2,
	};
}

function buildTrueFalse(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const isTrue = rng.chance(0.5);
	const useMult = profile.allowMultiplication && rng.chance(0.5);

	let expr = "";
	let exact = 0;
	let shown = 0;

	if (useMult) {
		const a = rng.int(4, Math.min(35, profile.maxOp));
		const b = rng.int(3, 19);
		exact = a * b;
		expr = `${formatNumber(a)} × ${formatNumber(b)}`;
		const offset = isTrue ? 0 : rng.pick([-10, -2, -1, 1, 2, 10]);
		shown = exact + offset;
	} else {
		const a = rng.int(profile.minOp, profile.maxOp);
		const b = rng.int(profile.minOp, profile.maxOp);
		exact = a + b;
		expr = `${formatNumber(a)} + ${formatNumber(b)}`;
		const offset = isTrue ? 0 : rng.pick([-10, -2, -1, 1, 2, 10]);
		shown = exact + offset;
	}

	if (shown <= 0) {
		return null;
	}

	const expected = shown === exact;
	const explanation = expected
		? `Verdadeiro: ${expr} é exatamente ${formatNumber(exact)}.`
		: `Falso: ${expr} vale ${formatNumber(exact)}, e não ${formatNumber(shown)}.`;

	return makeExercise({
		generatorId: "GER-DES-001",
		skillId: "ari.operacoes-combinadas",
		challengeType: "verdadeiro_ou_falso",
		level,
		parameters: {
			expressao: expr,
			valor_exato: exact,
			valor_exibido: shown,
			afirmacao_verdadeira: expected,
		},
		dimensions: dimensionsFor(level, Math.max(exact, shown), useMult),
		statement: `Verdadeiro ou falso: ${expr} = ${formatNumber(shown)}?`,
		answerType: "boolean",
		expectedAnswer: expected,
		acceptedAnswers: [],
		distractors: [!expected],
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `des:vf:${expr}:${shown}`,
	});
}

export const challengeTrueFalseGenerator: Generator = {
	id: "GER-DES-001",
	skillId: "ari.operacoes-combinadas",
	name: "Verdadeiro ou falso",
	generate(level, options) {
		return runGeneration("GER-DES-001", level, options, buildTrueFalse);
	},
};
