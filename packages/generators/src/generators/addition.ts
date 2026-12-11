import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import type { Level } from "../levels";
import {
	clampInt,
	countAdditionRegroups,
	digitsOf,
	formatNumber,
	sum,
} from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import {
	chooseNearBase,
	type NearBase,
	numericDistractors,
	PROXIMITY_UNITS,
	type Proximity,
} from "./shared";

type Distribuicao = "uniforme" | "balanceada" | "assimetrica";

interface Profile {
	minParcelas: number;
	maxParcelas: number;
	maxParcela: number;
	maxDigitos: number;
	maxReagrupamentos: number;
	maxResultado: number;
	proximidades: readonly Proximity[];
	distribuicoes: readonly Distribuicao[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minParcelas: 2,
		maxParcelas: 2,
		maxParcela: 20,
		maxDigitos: 2,
		maxReagrupamentos: 1,
		maxResultado: 40,
		proximidades: ["nenhuma"],
		distribuicoes: ["uniforme", "balanceada"],
	},
	basico: {
		minParcelas: 2,
		maxParcelas: 2,
		maxParcela: 99,
		maxDigitos: 2,
		maxReagrupamentos: 1,
		maxResultado: 198,
		proximidades: ["nenhuma"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
	intermediario: {
		minParcelas: 2,
		maxParcelas: 3,
		maxParcela: 999,
		maxDigitos: 3,
		maxReagrupamentos: 2,
		maxResultado: 2997,
		proximidades: ["dezena", "centena"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
	avancado: {
		minParcelas: 3,
		maxParcelas: 4,
		maxParcela: 999,
		maxDigitos: 3,
		maxReagrupamentos: 3,
		maxResultado: 3996,
		proximidades: ["dezena", "centena"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
	superior: {
		minParcelas: 3,
		maxParcelas: 5,
		maxParcela: 9999,
		maxDigitos: 4,
		maxReagrupamentos: 4,
		maxResultado: 49995,
		proximidades: ["dezena", "centena", "milhar"],
		distribuicoes: ["uniforme", "balanceada", "assimetrica"],
	},
};

function randomParcel(
	rng: Rng,
	profile: Profile,
	distribution: Distribuicao,
	first: boolean,
): number {
	if (distribution === "balanceada") {
		const centerMin = Math.max(1, Math.ceil(profile.maxParcela / 2));
		const center = rng.int(centerMin, profile.maxParcela);
		const spread = Math.max(1, Math.floor(profile.maxParcela / 5));
		return clampInt(
			rng.int(center - spread, center + spread),
			1,
			profile.maxParcela,
		);
	}
	if (distribution === "assimetrica") {
		if (first) {
			return rng.int(
				Math.max(1, Math.ceil(profile.maxParcela / 2)),
				profile.maxParcela,
			);
		}
		return rng.int(1, Math.max(1, Math.floor(profile.maxParcela / 10)));
	}
	return rng.int(1, profile.maxParcela);
}

function buildAddition(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const parcelCount = rng.int(profile.minParcelas, profile.maxParcelas);
	const distribution = rng.pick(profile.distribuicoes);
	const parcels: number[] = [];

	for (let index = 0; index < parcelCount; index++) {
		parcels.push(randomParcel(rng, profile, distribution, index === 0));
	}

	const requestedProximity = rng.pick(profile.proximidades);
	let compensation: NearBase | null = null;
	if (requestedProximity !== "nenhuma") {
		const nearBase = chooseNearBase(
			rng,
			PROXIMITY_UNITS[requestedProximity],
			1,
			profile.maxParcela,
		);
		if (nearBase !== null) {
			const index = rng.int(0, parcelCount - 1);
			parcels[index] = nearBase.value;
			compensation = nearBase;
		}
	}
	const proximity: Proximity =
		compensation === null ? "nenhuma" : requestedProximity;

	if (
		parcels.some(
			(parcel) =>
				parcel < 1 ||
				parcel > profile.maxParcela ||
				digitsOf(parcel) > profile.maxDigitos,
		)
	) {
		return null;
	}

	const total = sum(parcels);
	const regroups = countAdditionRegroups(parcels);

	if (total > profile.maxResultado || regroups > profile.maxReagrupamentos) {
		return null;
	}
	if (parcels.every((parcel) => parcel === 1)) {
		return null;
	}

	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(profile.maxParcela),
		estrutura: clampDimension(
			proximity === "nenhuma" ? (parcelCount > 2 ? 3 : 2) : 4,
		),
		etapas: clampDimension(parcelCount + (regroups > 0 ? 1 : 0)),
		reagrupamento: clampDimension(regroups === 0 ? 1 : regroups),
		familiaridade: clampDimension(proximity === "nenhuma" ? 2 : 4),
		flexibilidade: clampDimension(parcelCount >= 3 ? 4 : 2),
		dependencias: 1,
	};

	const expression = parcels.map(formatNumber).join(" + ");
	const explanation = buildExplanation(parcels, total, compensation);

	return makeExercise({
		generatorId: "GER-ARI-001",
		skillId: "ari.adicao",
		level,
		parameters: {
			num_parcelas: parcelCount,
			max_parcela: profile.maxParcela,
			max_digitos: profile.maxDigitos,
			max_reagrupamentos: profile.maxReagrupamentos,
			max_resultado: profile.maxResultado,
			proximidade_base: proximity,
			distribuicao: distribution,
			parcelas: parcels,
		},
		dimensions,
		statement: `Quanto é ${expression}?`,
		answerType: "integer",
		expectedAnswer: total,
		distractors: numericDistractors(total, rng, [1, -1, 10, -10, 9, -9, 11]),
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `adicao:${[...parcels].sort((left, right) => left - right).join("+")}`,
	});
}

function buildExplanation(
	parcels: readonly number[],
	total: number,
	compensation: NearBase | null,
): string {
	if (compensation !== null) {
		const { value, base } = compensation;
		const delta = base - value;
		const rest = total - value;
		return `Compense ${formatNumber(value)} para ${formatNumber(base)}: ${formatNumber(value)} + ${formatNumber(rest)} = ${formatNumber(base)} + ${formatNumber(rest - delta)} = ${formatNumber(total)}.`;
	}

	if (parcels.length === 2) {
		const [left, right] = parcels as [number, number];
		const rounded = Math.floor(right / 10) * 10;
		if (rounded > 0) {
			return `Decomponha ${formatNumber(right)} em ${formatNumber(rounded)} + ${formatNumber(right - rounded)}: ${formatNumber(left)} + ${formatNumber(rounded)} = ${formatNumber(left + rounded)}, depois some ${formatNumber(right - rounded)} para chegar a ${formatNumber(total)}.`;
		}
		const pivot = 10 - (left % 10);
		return `Complete a dezena: ${formatNumber(left)} + ${formatNumber(pivot)} = ${formatNumber(left + pivot)}; como faltam ${formatNumber(right - pivot)}, o total é ${formatNumber(total)}.`;
	}

	const sorted = [...parcels].sort((left, right) => left - right);
	const first = sorted[0] as number;
	const last = sorted[sorted.length - 1] as number;
	return `Agrupe as parcelas para facilitar: ${formatNumber(first)} + ${formatNumber(last)} = ${formatNumber(first + last)}, e depois some as demais até ${formatNumber(total)}.`;
}

export const additionGenerator: Generator = {
	id: "GER-ARI-001",
	skillId: "ari.adicao",
	name: "Adição",
	generate(level, options) {
		return runGeneration("GER-ARI-001", level, options, buildAddition);
	},
};
