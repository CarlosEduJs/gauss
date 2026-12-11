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

type RegularityType =
	| "soma_constante"
	| "multiplicacao_simples"
	| "afim_soma"
	| "afim_subtracao"
	| "quadrado_mais_k";

interface Profile {
	rules: readonly RegularityType[];
	minExamples: number;
	maxExamples: number;
	minInput: number;
	maxInput: number;
	minMult: number;
	maxMult: number;
	minOffset: number;
	maxOffset: number;
	maxOutput: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		rules: ["soma_constante", "multiplicacao_simples"],
		minExamples: 3,
		maxExamples: 3,
		minInput: 1,
		maxInput: 10,
		minMult: 2,
		maxMult: 4,
		minOffset: 2,
		maxOffset: 10,
		maxOutput: 50,
	},
	basico: {
		rules: ["multiplicacao_simples", "afim_soma"],
		minExamples: 3,
		maxExamples: 3,
		minInput: 2,
		maxInput: 12,
		minMult: 2,
		maxMult: 5,
		minOffset: 1,
		maxOffset: 10,
		maxOutput: 100,
	},
	intermediario: {
		rules: ["afim_soma", "afim_subtracao"],
		minExamples: 3,
		maxExamples: 3,
		minInput: 2,
		maxInput: 15,
		minMult: 2,
		maxMult: 6,
		minOffset: 1,
		maxOffset: 15,
		maxOutput: 150,
	},
	avancado: {
		rules: ["afim_soma", "afim_subtracao", "quadrado_mais_k"],
		minExamples: 3,
		maxExamples: 4,
		minInput: 3,
		maxInput: 20,
		minMult: 2,
		maxMult: 9,
		minOffset: 1,
		maxOffset: 20,
		maxOutput: 400,
	},
	superior: {
		rules: ["afim_soma", "afim_subtracao", "quadrado_mais_k"],
		minExamples: 4,
		maxExamples: 4,
		minInput: 4,
		maxInput: 25,
		minMult: 3,
		maxMult: 12,
		minOffset: 2,
		maxOffset: 30,
		maxOutput: 1000,
	},
};

function applyRule(
	rule: RegularityType,
	input: number,
	mult: number,
	offset: number,
): number {
	switch (rule) {
		case "soma_constante":
			return input + offset;
		case "multiplicacao_simples":
			return input * mult;
		case "afim_soma":
			return input * mult + offset;
		case "afim_subtracao":
			return input * mult - offset;
		case "quadrado_mais_k":
			return input * input + offset;
	}
}

function describeRule(
	rule: RegularityType,
	input: number,
	mult: number,
	offset: number,
): { ruleText: string; calcText: string } {
	switch (rule) {
		case "soma_constante":
			return {
				ruleText: `somar ${formatNumber(offset)}`,
				calcText: `${formatNumber(input)} + ${formatNumber(offset)}`,
			};
		case "multiplicacao_simples":
			return {
				ruleText: `multiplicar por ${formatNumber(mult)}`,
				calcText: `${formatNumber(input)} × ${formatNumber(mult)}`,
			};
		case "afim_soma":
			return {
				ruleText: `multiplicar por ${formatNumber(mult)} e somar ${formatNumber(offset)}`,
				calcText: `${formatNumber(input)} × ${formatNumber(mult)} + ${formatNumber(offset)}`,
			};
		case "afim_subtracao":
			return {
				ruleText: `multiplicar por ${formatNumber(mult)} e subtrair ${formatNumber(offset)}`,
				calcText: `${formatNumber(input)} × ${formatNumber(mult)} − ${formatNumber(offset)}`,
			};
		case "quadrado_mais_k":
			return {
				ruleText: `elevar ao quadrado e somar ${formatNumber(offset)}`,
				calcText: `${formatNumber(input)}² + ${formatNumber(offset)}`,
			};
	}
}

function dimensionsFor(
	level: Level,
	rule: RegularityType,
	maxOutput: number,
): DifficultyDimensions {
	const structureByRule: Record<RegularityType, number> = {
		soma_constante: 1,
		multiplicacao_simples: 2,
		afim_soma: 3,
		afim_subtracao: 4,
		quadrado_mais_k: 5,
	};
	return {
		magnitude: magnitudeScore(maxOutput),
		estrutura: clampDimension(structureByRule[rule]),
		etapas: clampDimension(
			rule === "soma_constante" || rule === "multiplicacao_simples" ? 2 : 3,
		),
		reagrupamento: clampDimension(rule === "quadrado_mais_k" ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(
			rule === "afim_soma" || rule === "afim_subtracao" ? 3 : 2,
		),
		dependencias: 2,
	};
}

function buildRegularity(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const rule = rng.pick(profile.rules);
	const exampleCount = rng.int(profile.minExamples, profile.maxExamples);
	const mult =
		rule === "soma_constante" ? 1 : rng.int(profile.minMult, profile.maxMult);
	const offset =
		rule === "multiplicacao_simples"
			? 0
			: rng.int(profile.minOffset, profile.maxOffset);

	const inputsSet = new Set<number>();
	for (
		let attempt = 0;
		attempt < 50 && inputsSet.size < exampleCount + 1;
		attempt++
	) {
		const candidate = rng.int(profile.minInput, profile.maxInput);
		const output = applyRule(rule, candidate, mult, offset);
		if (output >= 1 && output <= profile.maxOutput) {
			inputsSet.add(candidate);
		}
	}
	if (inputsSet.size !== exampleCount + 1) {
		return null;
	}

	const allInputs = [...inputsSet].sort((a, b) => a - b);
	const targetInput = allInputs.pop();
	if (targetInput === undefined) {
		return null;
	}

	const exampleOutputs = allInputs.map((input) =>
		applyRule(rule, input, mult, offset),
	);
	const result = applyRule(rule, targetInput, mult, offset);
	if (result < 1 || result > profile.maxOutput) {
		return null;
	}

	const pairsText = allInputs
		.map(
			(input, index) =>
				`${formatNumber(input)} → ${formatNumber(exampleOutputs[index] as number)}`,
		)
		.join(", ");

	const { ruleText, calcText } = describeRule(rule, targetInput, mult, offset);
	const candidates = [
		targetInput * mult,
		targetInput * mult + offset,
		Math.max(1, targetInput * mult - offset),
		(exampleOutputs[exampleOutputs.length - 1] as number) + offset,
		applyRule(rule, targetInput + 1, mult, offset),
		applyRule(rule, Math.max(1, targetInput - 1), mult, offset),
	];

	return makeExercise({
		generatorId: "GER-RAC-002",
		skillId: "rac.regularidades",
		level,
		parameters: {
			tipo_regra: rule,
			multiplicador: mult,
			deslocamento: offset,
			entradas: allInputs,
			saidas: exampleOutputs,
			entrada_alvo: targetInput,
			resultado: result,
			max_saida: profile.maxOutput,
		},
		dimensions: dimensionsFor(level, rule, Math.max(result, ...exampleOutputs)),
		statement: `Observe a regularidade: ${pairsText}. Seguindo a mesma regra, qual é a saída para ${formatNumber(targetInput)}?`,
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
		explanation: `Em cada par, a saída segue a regra: ${ruleText}. Aplicando à entrada ${formatNumber(targetInput)}, obtemos ${calcText} = ${formatNumber(result)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `rac:reg:${rule}:${mult}:${offset}:${targetInput}`,
	});
}

export const reasoningRegularitiesGenerator: Generator = {
	id: "GER-RAC-002",
	skillId: "rac.regularidades",
	name: "Regularidades",
	generate(level, options) {
		return runGeneration("GER-RAC-002", level, options, buildRegularity);
	},
};
