import { LEVEL_INDEX, type Level } from "./levels";
import type {
	Difficulty,
	DifficultyDimension,
	DifficultyDimensions,
} from "./types";

const WEIGHTS: Record<keyof DifficultyDimensions, number> = {
	magnitude: 0.2,
	estrutura: 0.2,
	etapas: 0.15,
	reagrupamento: 0.15,
	familiaridade: 0.1,
	flexibilidade: 0.1,
	dependencias: 0.1,
};

export function clampDimension(value: number): DifficultyDimension {
	const rounded = Math.round(value);
	return Math.min(5, Math.max(1, rounded)) as DifficultyDimension;
}

export function magnitudeScore(value: number): DifficultyDimension {
	const magnitude = Math.abs(value);
	if (magnitude <= 20) {
		return 1;
	}
	if (magnitude <= 99) {
		return 2;
	}
	if (magnitude <= 999) {
		return 3;
	}
	if (magnitude <= 9999) {
		return 4;
	}
	return 5;
}

export function computeDifficultyScore(
	level: Level,
	dimensions: DifficultyDimensions,
): number {
	let weighted = 0;
	for (const key of Object.keys(WEIGHTS) as (keyof DifficultyDimensions)[]) {
		weighted += WEIGHTS[key] * dimensions[key];
	}
	const adjustment = Math.min(0.4, Math.max(-0.4, (weighted - 3) * 0.2));
	return Math.min(5, Math.max(1, Math.round(LEVEL_INDEX[level] + adjustment)));
}

export function createDifficulty(
	level: Level,
	dimensions: DifficultyDimensions,
): Difficulty {
	return {
		level,
		dimensions,
		score: computeDifficultyScore(level, dimensions),
	};
}
