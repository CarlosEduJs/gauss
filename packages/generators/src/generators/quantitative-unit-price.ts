import {
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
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

type UnitPriceType = "preco_unitario" | "comparacao_pacotes";

interface Profile {
	types: readonly UnitPriceType[];
	minQty: number;
	maxQty: number;
	minUnitCents: number;
	maxUnitCents: number;
	unitCentsStep: number;
	allowUnitConversion: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["preco_unitario"],
		minQty: 2,
		maxQty: 10,
		minUnitCents: 200,
		maxUnitCents: 3000,
		unitCentsStep: 100,
		allowUnitConversion: false,
	},
	basico: {
		types: ["preco_unitario", "comparacao_pacotes"],
		minQty: 2,
		maxQty: 12,
		minUnitCents: 150,
		maxUnitCents: 3500,
		unitCentsStep: 50,
		allowUnitConversion: false,
	},
	intermediario: {
		types: ["preco_unitario", "comparacao_pacotes"],
		minQty: 3,
		maxQty: 15,
		minUnitCents: 120,
		maxUnitCents: 4000,
		unitCentsStep: 10,
		allowUnitConversion: true,
	},
	avancado: {
		types: ["preco_unitario", "comparacao_pacotes"],
		minQty: 4,
		maxQty: 20,
		minUnitCents: 125,
		maxUnitCents: 5000,
		unitCentsStep: 25,
		allowUnitConversion: true,
	},
	superior: {
		types: ["preco_unitario", "comparacao_pacotes"],
		minQty: 4,
		maxQty: 25,
		minUnitCents: 110,
		maxUnitCents: 8000,
		unitCentsStep: 10,
		allowUnitConversion: true,
	},
};

function formatMoney(cents: number): string {
	return `R$ ${formatDecimal(trimDecimal({ units: cents, scale: 2 }))}`;
}

function dimensionsFor(
	level: Level,
	type: UnitPriceType,
	maxCents: number,
	converted: boolean,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(Math.round(maxCents / 100)),
		estrutura: clampDimension(
			(type === "comparacao_pacotes" ? 3 : 2) + (converted ? 1 : 0),
		),
		etapas: clampDimension(
			(type === "comparacao_pacotes" ? 3 : 2) + (converted ? 1 : 0),
		),
		reagrupamento: clampDimension(converted ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(converted ? 4 : 3),
		dependencias: 3,
	};
}

function buildUnitPrice(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);

	const pickUnitCents = () => {
		const minS = Math.ceil(profile.minUnitCents / profile.unitCentsStep);
		const maxS = Math.floor(profile.maxUnitCents / profile.unitCentsStep);
		return rng.int(minS, maxS) * profile.unitCentsStep;
	};

	if (type === "preco_unitario") {
		const qty = rng.int(profile.minQty, profile.maxQty);
		const unitCents = pickUnitCents();
		const totalCents = qty * unitCents;
		const unitDec = trimDecimal({ units: unitCents, scale: 2 });

		const candidates: ScaledDecimal[] = [
			trimDecimal({ units: totalCents, scale: 2 }),
			shiftDecimal(unitDec, 1),
			shiftDecimal(unitDec, -1),
			{
				units: unitDec.units + pow10(unitDec.scale),
				scale: unitDec.scale,
			},
			{
				units: Math.max(1, unitDec.units - pow10(unitDec.scale)),
				scale: unitDec.scale,
			},
		];

		return makeExercise({
			generatorId: "GER-PEN-002",
			skillId: "pen.preco-por-unidade",
			level,
			parameters: {
				tipo: "preco_unitario",
				quantidade: qty,
				preco_total: decimalNumber(
					trimDecimal({ units: totalCents, scale: 2 }),
				),
				preco_unitario: decimalNumber(unitDec),
			},
			dimensions: dimensionsFor(level, type, totalCents, false),
			statement: `Um pacote com ${formatNumber(qty)} unidades custa ${formatMoney(totalCents)}. Qual é o preço por unidade (em R$)?`,
			answerType: "decimal",
			expectedAnswer: decimalNumber(unitDec),
			acceptedAnswers: [],
			distractors: decimalDistractors(unitDec, candidates, rng),
			explanation: `Dividindo o preço total pela quantidade de unidades: ${formatMoney(totalCents)} ÷ ${formatNumber(qty)} = ${formatMoney(unitCents)}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `pen:unit:single:${qty}:${unitCents}`,
		});
	}

	const useConversion = profile.allowUnitConversion && rng.chance(0.5);
	if (useConversion) {
		// Compare 500 g (0.5 kg) vs 2 kg (2000 g) or 250 mL (0.25 L) vs 1 L
		const kgOrL = rng.pick([1, 2]);
		const smallGrams = rng.pick([250, 500]);
		const pricePerKgA = pickUnitCents();
		const pricePerKgB = pickUnitCents();
		const priceA = Math.round((pricePerKgA * smallGrams) / 1000);
		const priceB = pricePerKgB * kgOrL;
		if ((pricePerKgA * smallGrams) % 1000 !== 0 || priceA <= 0) {
			return null;
		}
		const relation =
			pricePerKgA === pricePerKgB ? "=" : pricePerKgA < pricePerKgB ? "<" : ">";
		const distractors = (["<", ">", "="] as const).filter(
			(s) => s !== relation,
		);

		return makeExercise({
			generatorId: "GER-PEN-002",
			skillId: "pen.preco-por-unidade",
			level,
			parameters: {
				tipo: "comparacao_pacotes",
				preco_unitario_a: decimalNumber(
					trimDecimal({ units: pricePerKgA, scale: 2 }),
				),
				preco_unitario_b: decimalNumber(
					trimDecimal({ units: pricePerKgB, scale: 2 }),
				),
				relacao: relation,
			},
			dimensions: dimensionsFor(level, type, Math.max(priceA, priceB), true),
			statement: `Compare o preço por quilo: Pacote A (${formatNumber(smallGrams)} g por ${formatMoney(priceA)}) [?] Pacote B (${formatNumber(kgOrL)} kg por ${formatMoney(priceB)}).`,
			answerType: "comparison_symbol",
			expectedAnswer: relation,
			acceptedAnswers: [],
			distractors: [...distractors],
			explanation: `O Pacote A equivale a ${formatMoney(pricePerKgA)} por kg e o Pacote B equivale a ${formatMoney(pricePerKgB)} por kg. Portanto, Pacote A ${relation} Pacote B.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `pen:unit:conv:${smallGrams}:${priceA}:${kgOrL}:${priceB}`,
		});
	}

	const qA = rng.int(profile.minQty, profile.maxQty);
	const qB = rng.int(profile.minQty, profile.maxQty);
	if (qA === qB) {
		return null;
	}
	const uA = pickUnitCents();
	const uB = pickUnitCents();
	const totalA = qA * uA;
	const totalB = qB * uB;
	const relation = uA === uB ? "=" : uA < uB ? "<" : ">";
	const distractors = (["<", ">", "="] as const).filter((s) => s !== relation);

	return makeExercise({
		generatorId: "GER-PEN-002",
		skillId: "pen.preco-por-unidade",
		level,
		parameters: {
			tipo: "comparacao_pacotes",
			preco_unitario_a: decimalNumber(trimDecimal({ units: uA, scale: 2 })),
			preco_unitario_b: decimalNumber(trimDecimal({ units: uB, scale: 2 })),
			relacao: relation,
		},
		dimensions: dimensionsFor(level, type, Math.max(totalA, totalB), false),
		statement: `Compare o preço por unidade: Pacote A (${formatNumber(qA)} un. por ${formatMoney(totalA)}) [?] Pacote B (${formatNumber(qB)} un. por ${formatMoney(totalB)}).`,
		answerType: "comparison_symbol",
		expectedAnswer: relation,
		acceptedAnswers: [],
		distractors: [...distractors],
		explanation: `O Pacote A custa ${formatMoney(uA)} por unidade e o Pacote B custa ${formatMoney(uB)} por unidade. Portanto, Pacote A ${relation} Pacote B.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `pen:unit:cmp:${qA}:${uA}:${qB}:${uB}`,
	});
}

export const quantitativeUnitPriceGenerator: Generator = {
	id: "GER-PEN-002",
	skillId: "pen.preco-por-unidade",
	name: "Preço por unidade",
	generate(level, options) {
		return runGeneration("GER-PEN-002", level, options, buildUnitPrice);
	},
};
