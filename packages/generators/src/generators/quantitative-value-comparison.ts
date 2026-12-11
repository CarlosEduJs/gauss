import {
	compareDecimals,
	decimalNumber,
	formatDecimal,
	type ScaledDecimal,
	trimDecimal,
} from "../decimals";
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

type ValueComparisonType = "compra_multipla" | "valor_com_ajuste";
type ComparisonSymbol = "<" | ">" | "=";

interface Profile {
	types: readonly ValueComparisonType[];
	minPriceCents: number;
	maxPriceCents: number;
	centsStep: number;
	maxQty: number;
	maxDiffCents: number | null;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["valor_com_ajuste"],
		minPriceCents: 1000,
		maxPriceCents: 6000,
		centsStep: 100,
		maxQty: 4,
		maxDiffCents: null,
	},
	basico: {
		types: ["compra_multipla", "valor_com_ajuste"],
		minPriceCents: 400,
		maxPriceCents: 8000,
		centsStep: 100,
		maxQty: 6,
		maxDiffCents: null,
	},
	intermediario: {
		types: ["compra_multipla", "valor_com_ajuste"],
		minPriceCents: 350,
		maxPriceCents: 12000,
		centsStep: 50,
		maxQty: 8,
		maxDiffCents: 800,
	},
	avancado: {
		types: ["compra_multipla", "valor_com_ajuste"],
		minPriceCents: 250,
		maxPriceCents: 20000,
		centsStep: 25,
		maxQty: 12,
		maxDiffCents: 500,
	},
	superior: {
		types: ["compra_multipla", "valor_com_ajuste"],
		minPriceCents: 210,
		maxPriceCents: 40000,
		centsStep: 10,
		maxQty: 15,
		maxDiffCents: 300,
	},
};

function formatMoney(cents: number): string {
	const scaled: ScaledDecimal = trimDecimal({ units: cents, scale: 2 });
	return `R$ ${formatDecimal(scaled)}`;
}

function dimensionsFor(
	level: Level,
	type: ValueComparisonType,
	maxCents: number,
	relation: ComparisonSymbol,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(Math.round(maxCents / 100)),
		estrutura: clampDimension(type === "compra_multipla" ? 3 : 2),
		etapas: 3,
		reagrupamento: clampDimension(relation === "=" ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(relation === "=" ? 3 : 2),
		dependencias: 2,
	};
}

function buildValueComparison(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);

	const pickCents = (min: number, max: number): number | null => {
		const minS = Math.ceil(min / profile.centsStep);
		const maxS = Math.floor(max / profile.centsStep);
		if (minS > maxS) {
			return null;
		}
		return rng.int(minS, maxS) * profile.centsStep;
	};

	let leftCents = 0;
	let rightCents = 0;
	let leftDesc = "";
	let rightDesc = "";

	if (type === "compra_multipla") {
		const q1 = rng.int(2, profile.maxQty);
		const q2 = rng.int(2, profile.maxQty);
		if (q1 === q2) {
			return null;
		}
		const p1 = pickCents(
			profile.minPriceCents,
			Math.min(profile.maxPriceCents, 5000),
		);
		if (p1 === null) {
			return null;
		}
		leftCents = q1 * p1;
		let p2: number | null = null;
		if (profile.maxDiffCents !== null) {
			const approxP2 =
				Math.round(leftCents / q2 / profile.centsStep) * profile.centsStep;
			const spreadSteps = Math.max(
				1,
				Math.floor(profile.maxDiffCents / q2 / profile.centsStep),
			);
			const minP2 = Math.max(
				profile.minPriceCents,
				approxP2 - spreadSteps * profile.centsStep,
			);
			const maxP2 = Math.min(
				profile.maxPriceCents,
				approxP2 + spreadSteps * profile.centsStep,
			);
			p2 = pickCents(minP2, maxP2);
		} else {
			p2 = pickCents(
				profile.minPriceCents,
				Math.min(profile.maxPriceCents, 5000),
			);
		}
		if (p2 === null) {
			return null;
		}
		rightCents = q2 * p2;
		leftDesc = `${formatNumber(q1)} itens de ${formatMoney(p1)}`;
		rightDesc = `${formatNumber(q2)} itens de ${formatMoney(p2)}`;
	} else {
		const v1 = pickCents(profile.minPriceCents, profile.maxPriceCents);
		if (v1 === null) {
			return null;
		}
		const d1 = pickCents(100, Math.floor(v1 * 0.4));
		if (d1 === null) {
			return null;
		}
		leftCents = v1 - d1;
		let v2: number | null = null;
		let d2: number | null = null;
		if (profile.maxDiffCents !== null) {
			const delta = pickCents(-profile.maxDiffCents, profile.maxDiffCents);
			if (delta === null) {
				return null;
			}
			rightCents = leftCents + delta;
			d2 = pickCents(100, Math.max(100, Math.floor(rightCents * 0.4)));
			if (d2 === null) {
				return null;
			}
			v2 = rightCents + d2;
		} else {
			v2 = pickCents(profile.minPriceCents, profile.maxPriceCents);
			if (v2 === null) {
				return null;
			}
			d2 = pickCents(100, Math.floor(v2 * 0.4));
			if (d2 === null) {
				return null;
			}
			rightCents = v2 - d2;
		}
		leftDesc = `${formatMoney(v1)} com desconto de ${formatMoney(d1)}`;
		rightDesc = `${formatMoney(v2)} com desconto de ${formatMoney(d2)}`;
	}

	if (leftCents <= 0 || rightCents <= 0) {
		return null;
	}
	if (
		profile.maxDiffCents !== null &&
		Math.abs(leftCents - rightCents) > profile.maxDiffCents
	) {
		return null;
	}

	const leftDec = trimDecimal({ units: leftCents, scale: 2 });
	const rightDec = trimDecimal({ units: rightCents, scale: 2 });
	const cmp = compareDecimals(leftDec, rightDec);
	const relation: ComparisonSymbol = cmp === 0 ? "=" : cmp < 0 ? "<" : ">";
	const distractors = (["<", ">", "="] as const).filter(
		(sym) => sym !== relation,
	);

	return makeExercise({
		generatorId: "GER-PEN-001",
		skillId: "pen.comparacao-de-valores",
		level,
		parameters: {
			tipo: type,
			valor_esquerda: decimalNumber(leftDec),
			valor_direita: decimalNumber(rightDec),
			relacao: relation,
		},
		dimensions: dimensionsFor(
			level,
			type,
			Math.max(leftCents, rightCents),
			relation,
		),
		statement: `Compare o valor total da Opção A (${leftDesc}) com a Opção B (${rightDesc}): Opção A [?] Opção B.`,
		answerType: "comparison_symbol",
		expectedAnswer: relation,
		acceptedAnswers: [],
		distractors: [...distractors],
		explanation: `A Opção A custa ${formatMoney(leftCents)} e a Opção B custa ${formatMoney(rightCents)}. Portanto, Opção A ${relation} Opção B.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `pen:comp-val:${type}:${leftCents}:${rightCents}`,
	});
}

export const quantitativeValueComparisonGenerator: Generator = {
	id: "GER-PEN-001",
	skillId: "pen.comparacao-de-valores",
	name: "Comparação de valores",
	generate(level, options) {
		return runGeneration("GER-PEN-001", level, options, buildValueComparison);
	},
};
