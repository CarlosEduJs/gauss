import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import type { Level } from "../levels";
import { formatNumber, product, randomPartition, sum } from "../numbers";
import type { Rng } from "../rng";
import type {
	AnswerValue,
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";

type Tipo = "posicional" | "aditiva" | "multiplicativa";
type Aplicacao =
	| "nenhuma"
	| "adicao"
	| "subtracao"
	| "multiplicacao"
	| "divisao";

interface Profile {
	minNumero: number;
	maxNumero: number;
	tipos: readonly Tipo[];
	minPartes: number;
	maxPartes: number;
	aplicacoes: readonly Aplicacao[];
	multiplas: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minNumero: 10,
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
		maxNumero: 9999,
		tipos: ["aditiva", "multiplicativa"],
		minPartes: 3,
		maxPartes: 5,
		aplicacoes: ["nenhuma", "adicao", "subtracao", "multiplicacao", "divisao"],
		multiplas: true,
	},
};

const TYPE_SCORE: Record<Tipo, number> = {
	posicional: 2,
	aditiva: 3,
	multiplicativa: 4,
};

function placeValueParts(value: number): number[] {
	const digits = String(value).split("");
	const length = digits.length;
	return digits
		.map((digit, index) => Number(digit) * 10 ** (length - 1 - index))
		.filter((part) => part > 0);
}

function generatePositional(
	rng: Rng,
	min: number,
	max: number,
	parts: number,
): { number: number; parts: number[] } | null {
	const values: number[] = [];
	for (let index = 0; index < parts; index++) {
		values.push(rng.int(1, 9) * 10 ** (parts - 1 - index));
	}
	const number = sum(values);
	if (number < min || number > max) {
		return null;
	}
	return { number, parts: values };
}

function generateMultiplicative(
	rng: Rng,
	min: number,
	max: number,
	parts: number,
): { number: number; parts: number[] } | null {
	const maxFactor = Math.max(2, Math.floor(max ** (1 / parts)));
	const factors: number[] = [];
	for (let index = 0; index < parts; index++) {
		factors.push(rng.int(2, maxFactor));
	}
	const number = product(factors);
	if (number < min || number > max) {
		return null;
	}
	return { number, parts: factors };
}

function buildDecomposition(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const partCount = rng.int(profile.minPartes, profile.maxPartes);
	const application = rng.pick(profile.aplicacoes);
	const availableTypes = profile.tipos.filter(
		(candidate) =>
			candidate !== "multiplicativa" ||
			(application !== "adicao" && application !== "subtracao"),
	);
	const type = rng.pick(
		availableTypes.length > 0 ? availableTypes : profile.tipos,
	);

	let generated: { number: number; parts: number[] } | null = null;

	if (type === "posicional") {
		generated = generatePositional(
			rng,
			profile.minNumero,
			profile.maxNumero,
			partCount,
		);
	} else if (type === "multiplicativa") {
		generated = generateMultiplicative(
			rng,
			profile.minNumero,
			profile.maxNumero,
			partCount,
		);
	} else {
		const target = rng.int(profile.minNumero, profile.maxNumero);
		const positional = placeValueParts(target);
		const parts =
			positional.length === partCount
				? positional
				: randomPartition(rng, target, partCount);
		if (parts !== null) {
			generated = { number: target, parts };
		}
	}

	if (generated === null) {
		return null;
	}

	const { number: target, parts } = generated;
	const applicationOperand =
		application === "nenhuma"
			? null
			: chooseApplicationOperand(rng, application, target);

	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(profile.maxNumero),
		estrutura: clampDimension(TYPE_SCORE[type]),
		etapas: clampDimension(partCount),
		reagrupamento: 1,
		familiaridade: clampDimension(
			type === "posicional" ? 1 : type === "aditiva" ? 2 : 4,
		),
		flexibilidade: clampDimension(profile.multiplas || partCount >= 3 ? 4 : 2),
		dependencias: type === "multiplicativa" ? 2 : 1,
	};

	const restriction =
		type === "posicional"
			? "potencias_de_10"
			: type === "multiplicativa"
				? "fatores"
				: "parcelas_inteiras";

	return makeExercise({
		generatorId: "GER-ARI-005",
		skillId: "ari.decomposicao",
		level,
		parameters: {
			numero_referencia: target,
			tipo: type,
			qtd_partes: partCount,
			restricao: restriction,
			aplicacao: application,
			aplicacao_operando: applicationOperand,
			multiplas: profile.multiplas,
			partes: parts,
		},
		dimensions,
		statement: buildStatement(
			target,
			type,
			partCount,
			application,
			applicationOperand,
		),
		answerType: "term_set",
		expectedAnswer: parts,
		distractors: buildDistractors(target, parts, type, partCount),
		explanation: buildExplanation(
			target,
			parts,
			type,
			application,
			applicationOperand,
		),
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decomposicao:${type}:${target}:${[...parts].sort((left, right) => left - right).join("+")}`,
	});
}

function chooseApplicationOperand(
	rng: Rng,
	application: Exclude<Aplicacao, "nenhuma">,
	target: number,
): number {
	if (application === "adicao") {
		return rng.int(1, 99);
	}
	if (application === "subtracao") {
		return rng.int(1, Math.max(1, target));
	}
	return rng.int(2, 9);
}

function describeType(type: Tipo, parts: number): string {
	if (type === "posicional") {
		return parts === 2 ? "dezenas e unidades" : `${parts} ordens`;
	}
	if (type === "multiplicativa") {
		return `${parts} fatores`;
	}
	return `${parts} parcelas`;
}

function buildStatement(
	target: number,
	type: Tipo,
	parts: number,
	application: Aplicacao,
	operand: number | null,
): string {
	if (application === "nenhuma" || operand === null) {
		return `Decomponha ${formatNumber(target)} em ${describeType(type, parts)}.`;
	}
	const symbol =
		application === "adicao"
			? "+"
			: application === "subtracao"
				? "−"
				: application === "multiplicacao"
					? "×"
					: "÷";
	return `Decomponha ${formatNumber(target)} de um jeito que ajude a calcular ${formatNumber(target)} ${symbol} ${formatNumber(operand)}.`;
}

function buildExplanation(
	target: number,
	parts: readonly number[],
	type: Tipo,
	application: Aplicacao,
	operand: number | null,
): string {
	const symbol = type === "multiplicativa" ? " × " : " + ";
	const base = `${formatNumber(target)} = ${parts.map(formatNumber).join(symbol)}.`;

	if (application === "nenhuma" || operand === null) {
		return base;
	}

	if (application === "multiplicacao") {
		if (type === "multiplicativa") {
			return `${base} Assim, ${formatNumber(target)} × ${formatNumber(operand)} = ${[...parts, operand].map(formatNumber).join(" × ")}.`;
		}
		const distributed = parts
			.map((part) => formatNumber(part * operand))
			.join(" + ");
		return `${base} Assim, ${formatNumber(target)} × ${formatNumber(operand)} = (${parts.map(formatNumber).join(" + ")}) × ${formatNumber(operand)} = ${distributed}.`;
	}

	if (application === "divisao" && type === "multiplicativa") {
		return `${base} Isso permite reorganizar ${formatNumber(target)} ÷ ${formatNumber(operand)}.`;
	}

	return `${base} Essa decomposição ajuda a trabalhar a operação com parcelas mais simples.`;
}

function sameMultiset(
	left: readonly number[],
	right: readonly number[],
): boolean {
	if (left.length !== right.length) {
		return false;
	}
	const sortedLeft = [...left].sort((a, b) => a - b);
	const sortedRight = [...right].sort((a, b) => a - b);
	return sortedLeft.every((value, index) => value === sortedRight[index]);
}

function buildDistractors(
	target: number,
	parts: readonly number[],
	type: Tipo,
	partCount: number,
): AnswerValue[] {
	const result: AnswerValue[] = [];

	const add = (candidate: number[]) => {
		if (candidate.length !== partCount) {
			return;
		}
		if (sameMultiset(candidate, parts)) {
			return;
		}
		const duplicated = result.some(
			(value) =>
				Array.isArray(value) && sameMultiset(value as number[], candidate),
		);
		if (duplicated) {
			return;
		}
		result.push(candidate);
	};

	const digits = String(target).split("").map(Number);
	const wrongFirst = [...parts];
	wrongFirst[0] = (wrongFirst[0] as number) + 1;
	add(wrongFirst);
	add(digits);
	add([target, ...Array.from({ length: partCount - 1 }, () => 0)]);
	add([target, ...Array.from({ length: partCount - 1 }, () => 1)]);

	for (let offset = 2; result.length < 3 && offset <= 10; offset++) {
		const candidate = [...parts];
		candidate[0] = (candidate[0] as number) + offset;
		add(candidate);
	}

	if (type === "multiplicativa") {
		add([target, ...Array.from({ length: partCount - 1 }, () => target)]);
	}

	return result.slice(0, 3);
}

export const decompositionGenerator: Generator = {
	id: "GER-ARI-005",
	skillId: "ari.decomposicao",
	name: "Decomposição numérica",
	generate(level, options) {
		return runGeneration("GER-ARI-005", level, options, buildDecomposition);
	},
};
