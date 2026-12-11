import {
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
import { decimalDistractors } from "./decimal-shared";

interface Profile {
	minPrice: number;
	maxPrice: number;
	allowDiscount: boolean;
	allowCents: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minPrice: 4,
		maxPrice: 30,
		allowDiscount: false,
		allowCents: false,
	},
	basico: { minPrice: 6, maxPrice: 60, allowDiscount: true, allowCents: false },
	intermediario: {
		minPrice: 8,
		maxPrice: 120,
		allowDiscount: true,
		allowCents: true,
	},
	avancado: {
		minPrice: 12,
		maxPrice: 200,
		allowDiscount: true,
		allowCents: true,
	},
	superior: {
		minPrice: 15,
		maxPrice: 400,
		allowDiscount: true,
		allowCents: true,
	},
};

function formatMoney(cents: number): string {
	return `R$ ${formatDecimal(trimDecimal({ units: cents, scale: 2 }))}`;
}

function dimensionsFor(
	level: Level,
	maxCents: number,
	hasDiscount: boolean,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(Math.round(maxCents / 100)),
		estrutura: clampDimension(hasDiscount ? 4 : 2),
		etapas: clampDimension(hasDiscount ? 3 : 2),
		reagrupamento: 2,
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: 3,
		dependencias: 3,
	};
}

function buildMarket(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const useDiscount = profile.allowDiscount && rng.chance(0.5);

	const step = profile.allowCents ? 50 : 100;
	const minC = profile.minPrice * 100;
	const maxC = profile.maxPrice * 100;
	const itemCents =
		rng.int(Math.ceil(minC / step), Math.floor(maxC / step)) * step;

	if (!useDiscount) {
		const qty = rng.int(2, 5);
		const totalCents = itemCents * qty;
		const paidReais = Math.ceil((totalCents / 100 + 5) / 10) * 10;
		const paidCents = paidReais * 100;
		const changeCents = paidCents - totalCents;
		if (changeCents <= 0) {
			return null;
		}
		const changeDec = trimDecimal({ units: changeCents, scale: 2 });
		const candidates: ScaledDecimal[] = [
			trimDecimal({ units: totalCents, scale: 2 }),
			{ units: changeDec.units + 100, scale: changeDec.scale },
			{ units: Math.max(1, changeDec.units - 100), scale: changeDec.scale },
			{ units: changeDec.units + 50, scale: changeDec.scale },
		];

		return makeExercise({
			generatorId: "GER-DES-005",
			skillId: "pen.comparacao-de-valores",
			challengeType: "mercadinho",
			level,
			parameters: {
				cenario: "troco",
				quantidade: qty,
				preco_unitario: decimalNumber(
					trimDecimal({ units: itemCents, scale: 2 }),
				),
				total: decimalNumber(trimDecimal({ units: totalCents, scale: 2 })),
				pago: paidReais,
				troco: decimalNumber(changeDec),
			},
			dimensions: dimensionsFor(level, paidCents, false),
			statement: `No mercadinho, você comprou ${formatNumber(qty)} itens de ${formatMoney(itemCents)} e pagou com ${formatMoney(paidCents)}. Qual é o troco (em R$)?`,
			answerType: "decimal",
			expectedAnswer: decimalNumber(changeDec),
			acceptedAnswers: [],
			distractors: decimalDistractors(changeDec, candidates, rng),
			explanation: `O total da compra é ${formatNumber(qty)} × ${formatMoney(itemCents)} = ${formatMoney(totalCents)}. O troco é ${formatMoney(paidCents)} − ${formatMoney(totalCents)} = ${formatMoney(changeCents)}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `des:mkt:troco:${qty}:${itemCents}:${paidCents}`,
		});
	}

	const pct = rng.pick([10, 20, 25, 50]);
	const discountCents = (itemCents * pct) / 100;
	if (!Number.isInteger(discountCents)) {
		return null;
	}
	const finalCents = itemCents - discountCents;
	const finalDec = trimDecimal({ units: finalCents, scale: 2 });
	const candidates: ScaledDecimal[] = [
		trimDecimal({ units: discountCents, scale: 2 }),
		trimDecimal({ units: itemCents + discountCents, scale: 2 }),
		{ units: finalDec.units + 100, scale: finalDec.scale },
		{ units: Math.max(1, finalDec.units - 100), scale: finalDec.scale },
	];

	return makeExercise({
		generatorId: "GER-DES-005",
		skillId: "pen.comparacao-de-valores",
		challengeType: "mercadinho",
		level,
		parameters: {
			cenario: "desconto",
			preco_original: decimalNumber(
				trimDecimal({ units: itemCents, scale: 2 }),
			),
			desconto_percentual: pct,
			preco_final: decimalNumber(finalDec),
		},
		dimensions: dimensionsFor(level, itemCents, true),
		statement: `No mercadinho, um produto de ${formatMoney(itemCents)} está com ${formatNumber(pct)}% de desconto. Qual é o valor final a pagar (em R$)?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(finalDec),
		acceptedAnswers: [],
		distractors: decimalDistractors(finalDec, candidates, rng),
		explanation: `O desconto de ${formatNumber(pct)}% sobre ${formatMoney(itemCents)} vale ${formatMoney(discountCents)}. Logo, o valor final é ${formatMoney(itemCents)} − ${formatMoney(discountCents)} = ${formatMoney(finalCents)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `des:mkt:desc:${itemCents}:${pct}`,
	});
}

export const challengeMarketGenerator: Generator = {
	id: "GER-DES-005",
	skillId: "pen.comparacao-de-valores",
	name: "Mercadinho",
	generate(level, options) {
		return runGeneration("GER-DES-005", level, options, buildMarket);
	},
};
