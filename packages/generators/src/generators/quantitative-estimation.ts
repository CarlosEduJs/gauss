import { formatDecimal, trimDecimal } from "../decimals";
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

type QuantEstType = "soma_precos" | "multiplos_itens" | "desconto_aproximado";

interface Profile {
	types: readonly QuantEstType[];
	roundStep: number;
	useCents: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["soma_precos"],
		roundStep: 10,
		useCents: false,
	},
	basico: {
		types: ["soma_precos", "multiplos_itens"],
		roundStep: 10,
		useCents: false,
	},
	intermediario: {
		types: ["soma_precos", "multiplos_itens", "desconto_aproximado"],
		roundStep: 20,
		useCents: true,
	},
	avancado: {
		types: ["multiplos_itens", "desconto_aproximado"],
		roundStep: 50,
		useCents: true,
	},
	superior: {
		types: ["multiplos_itens", "desconto_aproximado"],
		roundStep: 100,
		useCents: true,
	},
};

function formatMoneyFromReais(reais: number): string {
	const cents = Math.round(reais * 100);
	return `R$ ${formatDecimal(trimDecimal({ units: cents, scale: 2 }))}`;
}

function dimensionsFor(
	level: Level,
	type: QuantEstType,
	estimate: number,
): DifficultyDimensions {
	const structureByType: Record<QuantEstType, number> = {
		soma_precos: 2,
		multiplos_itens: 3,
		desconto_aproximado: 4,
	};
	return {
		magnitude: magnitudeScore(estimate),
		estrutura: clampDimension(structureByType[type]),
		etapas: clampDimension(type === "desconto_aproximado" ? 3 : 2),
		reagrupamento: clampDimension(level === "inicial" ? 1 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: 3,
		dependencias: clampDimension(type === "desconto_aproximado" ? 3 : 2),
	};
}

function buildQuantitativeEstimation(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);

	let exact = 0;
	let statementPrefix = "";
	let approxNote = "";

	if (type === "soma_precos") {
		const count = level === "inicial" ? 2 : 3;
		const prices: number[] = [];
		for (let i = 0; i < count; i++) {
			const base = rng.int(2, 6) * 10;
			const delta = profile.useCents
				? rng.pick([-0.2, -0.1, 0.1, 0.2])
				: rng.pick([-2, -1, 1, 2]);
			prices.push(Number((base + delta).toFixed(2)));
		}
		exact = prices.reduce((acc, p) => acc + p, 0);
		statementPrefix = `Qual é a melhor estimativa para o total da compra: ${prices.map(formatMoneyFromReais).join(" + ")}`;
		approxNote = prices
			.map((p) => formatMoneyFromReais(Math.round(p / 10) * 10))
			.join(" + ");
	} else if (type === "multiplos_itens") {
		const qty = rng.int(3, 9);
		const base = rng.int(2, 8) * 10;
		const delta = profile.useCents
			? rng.pick([-0.2, -0.1, 0.1, 0.2])
			: rng.pick([-2, -1, 1, 2]);
		const price = Number((base + delta).toFixed(2));
		exact = qty * price;
		statementPrefix = `Qual é a melhor estimativa para o custo de ${formatNumber(qty)} itens de ${formatMoneyFromReais(price)}`;
		approxNote = `${formatNumber(qty)} × ${formatMoneyFromReais(base)}`;
	} else {
		const base = rng.int(2, 9) * 100;
		const price = base + rng.pick([-3, -2, 2, 3]);
		const pct = rng.pick([10, 20, 25, 30, 50]);
		exact = (price * (100 - pct)) / 100;
		statementPrefix = `Um item de ${formatMoneyFromReais(price)} tem ${formatNumber(pct)}% de desconto. Qual é a melhor estimativa para o preço final`;
		approxNote = `${formatNumber(100 - pct)}% de ${formatMoneyFromReais(base)}`;
	}

	const step = profile.roundStep;
	const estimate = Math.round(exact / step) * step;
	if (estimate < step) {
		return null;
	}
	const distBest = Math.abs(exact - estimate);

	const rawDistractors = [
		estimate * 10,
		Math.round(estimate / 10),
		estimate + step * 3,
		estimate - step * 3,
		estimate + step * 4,
		estimate - step * 4,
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
		if (Math.abs(exact - candidate) > distBest * 2.5) {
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
		generatorId: "GER-PEN-005",
		skillId: "pen.estimativas-quantitativas",
		level,
		parameters: {
			tipo: type,
			valor_exato: Number(exact.toFixed(2)),
			estimativa: estimate,
			opcoes: options,
		},
		dimensions: dimensionsFor(level, type, estimate),
		statement: `${statementPrefix} (em R$): ${options.map(formatNumber).join(", ")}?`,
		answerType: "integer",
		expectedAnswer: estimate,
		acceptedAnswers: [],
		distractors,
		explanation: `Arredondando para facilitar (${approxNote}), chegamos a R$ ${formatNumber(estimate)} como a melhor estimativa (valor exato próximo de R$ ${formatNumber(Math.round(exact))}).`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `pen:est:${type}:${estimate}:${Math.round(exact)}`,
	});
}

export const quantitativeEstimationGenerator: Generator = {
	id: "GER-PEN-005",
	skillId: "pen.estimativas-quantitativas",
	name: "Estimativas quantitativas",
	generate(level, options) {
		return runGeneration(
			"GER-PEN-005",
			level,
			options,
			buildQuantitativeEstimation,
		);
	},
};
