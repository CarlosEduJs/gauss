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

type RelationKind =
	| "soma_compensada"
	| "subtracao_compensada"
	| "fator_comum"
	| "dobro_metade";

type ComparisonSymbol = "<" | ">" | "=";

interface Profile {
	kinds: readonly RelationKind[];
	minOp: number;
	maxOp: number;
	maxValue: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		kinds: ["soma_compensada", "fator_comum"],
		minOp: 2,
		maxOp: 30,
		maxValue: 60,
	},
	basico: {
		kinds: ["soma_compensada", "subtracao_compensada", "fator_comum"],
		minOp: 5,
		maxOp: 80,
		maxValue: 180,
	},
	intermediario: {
		kinds: [
			"soma_compensada",
			"subtracao_compensada",
			"fator_comum",
			"dobro_metade",
		],
		minOp: 10,
		maxOp: 150,
		maxValue: 500,
	},
	avancado: {
		kinds: [
			"soma_compensada",
			"subtracao_compensada",
			"fator_comum",
			"dobro_metade",
		],
		minOp: 15,
		maxOp: 400,
		maxValue: 2000,
	},
	superior: {
		kinds: [
			"soma_compensada",
			"subtracao_compensada",
			"fator_comum",
			"dobro_metade",
		],
		minOp: 25,
		maxOp: 999,
		maxValue: 10000,
	},
};

function dimensionsFor(
	level: Level,
	kind: RelationKind,
	maxVal: number,
	relation: ComparisonSymbol,
): DifficultyDimensions {
	const structureByKind: Record<RelationKind, number> = {
		soma_compensada: 2,
		subtracao_compensada: 3,
		fator_comum: 2,
		dobro_metade: 4,
	};
	return {
		magnitude: magnitudeScore(maxVal),
		estrutura: clampDimension(structureByKind[kind]),
		etapas: clampDimension(kind === "dobro_metade" ? 3 : 2),
		reagrupamento: clampDimension(relation === "=" ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(kind === "dobro_metade" ? 4 : 3),
		dependencias: clampDimension(kind === "dobro_metade" ? 3 : 2),
	};
}

function buildEquality(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const kind = rng.pick(profile.kinds);
	const desired: ComparisonSymbol = rng.pick(["<", ">", "="]);
	const shift =
		desired === "=" ? 0 : desired === ">" ? -rng.int(1, 4) : rng.int(1, 4);

	let leftExpr = "";
	let rightExpr = "";
	let leftVal = 0;
	let rightVal = 0;
	let justification = "";

	if (kind === "soma_compensada") {
		const a = rng.int(profile.minOp, profile.maxOp);
		const b = rng.int(profile.minOp, profile.maxOp);
		const k = rng.int(1, Math.min(10, b - 1));
		if (k < 1) {
			return null;
		}
		const c = a + k;
		const d = b - k + shift;
		if (d < 1) {
			return null;
		}
		leftExpr = `${formatNumber(a)} + ${formatNumber(b)}`;
		rightExpr = `${formatNumber(c)} + ${formatNumber(d)}`;
		leftVal = a + b;
		rightVal = c + d;
		justification =
			shift === 0
				? `somar ${formatNumber(k)} a uma parcela e subtrair ${formatNumber(k)} da outra mantém a soma igual`
				: `ajustando as parcelas por compensação, a diferença é de ${formatNumber(Math.abs(leftVal - rightVal))}`;
	} else if (kind === "subtracao_compensada") {
		const b = rng.int(profile.minOp, Math.floor(profile.maxOp * 0.6));
		const a = b + rng.int(5, Math.max(6, Math.floor(profile.maxOp * 0.4)));
		const k = rng.int(1, Math.min(10, b - 1));
		const c = a + k;
		const d = b + k - shift;
		if (d < 1 || c <= d) {
			return null;
		}
		leftExpr = `${formatNumber(a)} − ${formatNumber(b)}`;
		rightExpr = `${formatNumber(c)} − ${formatNumber(d)}`;
		leftVal = a - b;
		rightVal = c - d;
		justification =
			shift === 0
				? `somar ${formatNumber(k)} ao minuendo e ao subtraendo mantém a diferença igual`
				: `comparando os deslocamentos do subtraendo, os resultados diferem em ${formatNumber(Math.abs(leftVal - rightVal))}`;
	} else if (kind === "fator_comum") {
		const common = rng.int(3, Math.min(25, Math.floor(profile.maxOp / 2)));
		const otherLeft = rng.int(
			2,
			Math.min(30, Math.floor(profile.maxValue / common)),
		);
		const delta = desired === "=" ? 0 : desired === ">" ? -1 : 1;
		const otherRight = otherLeft + delta;
		if (otherRight < 2) {
			return null;
		}
		if (desired === "=") {
			// Split common or use equivalent product like a * (b + c) vs a * b + a * c
			const p1 = Math.floor(otherLeft / 2);
			const p2 = otherLeft - p1;
			if (p1 < 1 || p2 < 1) {
				return null;
			}
			leftExpr = `${formatNumber(common)} × ${formatNumber(otherLeft)}`;
			rightExpr = `${formatNumber(common)} × ${formatNumber(p1)} + ${formatNumber(common)} × ${formatNumber(p2)}`;
			leftVal = common * otherLeft;
			rightVal = common * p1 + common * p2;
			justification = `pela distributividade, ${formatNumber(common)} × (${formatNumber(p1)} + ${formatNumber(p2)}) = ${formatNumber(common)} × ${formatNumber(otherLeft)}`;
		} else {
			leftExpr = `${formatNumber(common)} × ${formatNumber(otherLeft)}`;
			rightExpr = `${formatNumber(common)} × ${formatNumber(otherRight)}`;
			leftVal = common * otherLeft;
			rightVal = common * otherRight;
			justification = `ambos multiplicam ${formatNumber(common)}, então o maior fator (${formatNumber(Math.max(otherLeft, otherRight))}) produz o maior produto`;
		}
	} else {
		// dobro_metade
		const factorA = rng.int(2, Math.min(25, Math.floor(profile.maxOp / 2))) * 2;
		const factorB = rng.int(
			3,
			Math.min(40, Math.floor(profile.maxValue / factorA)),
		);
		const halfA = factorA / 2;
		const doubleB =
			factorB * 2 + (desired === "=" ? 0 : desired === ">" ? -1 : 1);
		if (doubleB < 2) {
			return null;
		}
		leftExpr = `${formatNumber(factorA)} × ${formatNumber(factorB)}`;
		rightExpr = `${formatNumber(halfA)} × ${formatNumber(doubleB)}`;
		leftVal = factorA * factorB;
		rightVal = halfA * doubleB;
		justification =
			desired === "="
				? "dividir um fator por 2 e dobrar o outro mantém o produto igual"
				: `metade de ${formatNumber(factorA)} é ${formatNumber(halfA)}, e o segundo fator foi ajustado para ${formatNumber(doubleB)}`;
	}

	if (
		leftExpr === rightExpr ||
		leftVal < 1 ||
		rightVal < 1 ||
		leftVal > profile.maxValue ||
		rightVal > profile.maxValue
	) {
		return null;
	}

	const relation: ComparisonSymbol =
		leftVal === rightVal ? "=" : leftVal < rightVal ? "<" : ">";
	const distractors = (["<", ">", "="] as const).filter(
		(symbol) => symbol !== relation,
	);

	return makeExercise({
		generatorId: "GER-RAC-004",
		skillId: "rac.igualdades-e-desigualdades",
		level,
		parameters: {
			tipo_relacao: kind,
			expressao_esquerda: leftExpr,
			expressao_direita: rightExpr,
			valor_esquerda: leftVal,
			valor_direita: rightVal,
			relacao: relation,
			max_valor: profile.maxValue,
		},
		dimensions: dimensionsFor(
			level,
			kind,
			Math.max(leftVal, rightVal),
			relation,
		),
		statement: `Qual símbolo completa corretamente a relação: ${leftExpr} [?] ${rightExpr}?`,
		answerType: "comparison_symbol",
		expectedAnswer: relation,
		acceptedAnswers: [],
		distractors: [...distractors],
		explanation: `Comparando as estruturas: ${leftExpr} vale ${formatNumber(leftVal)} e ${rightExpr} vale ${formatNumber(rightVal)} (${justification}). Portanto, ${leftExpr} ${relation} ${rightExpr}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `rac:ig:${kind}:${leftExpr}:${rightExpr}`,
	});
}

export const reasoningEqualitiesGenerator: Generator = {
	id: "GER-RAC-004",
	skillId: "rac.igualdades-e-desigualdades",
	name: "Igualdades e desigualdades",
	generate(level, options) {
		return runGeneration("GER-RAC-004", level, options, buildEquality);
	},
};
