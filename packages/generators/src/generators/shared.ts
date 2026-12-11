import type { Rng } from "../rng";

export type Proximity = "nenhuma" | "dezena" | "centena" | "milhar";

export const PROXIMITY_UNITS: Record<Exclude<Proximity, "nenhuma">, number> = {
	dezena: 10,
	centena: 100,
	milhar: 1000,
};

export interface NearBase {
	value: number;
	base: number;
}

export function chooseNearBase(
	rng: Rng,
	unit: number,
	min: number,
	max: number,
): NearBase | null {
	const maxBase = Math.floor(max / unit);
	if (maxBase < 1) {
		return null;
	}
	const base = unit * rng.int(1, maxBase);
	for (const delta of rng.shuffle([-2, -1, 1, 2])) {
		const value = base + delta;
		if (value >= min && value <= max) {
			return { value, base };
		}
	}
	return null;
}

export function numericDistractors(
	expected: number,
	rng: Rng,
	offsets: readonly number[],
	count = 3,
	minValue = 0,
): number[] {
	const result: number[] = [];

	const add = (candidate: number) => {
		if (!Number.isInteger(candidate)) {
			return;
		}
		if (candidate === expected || candidate < minValue) {
			return;
		}
		if (result.includes(candidate)) {
			return;
		}
		result.push(candidate);
	};

	for (const offset of rng.shuffle(offsets)) {
		add(expected + offset);
		if (result.length >= count) {
			return result;
		}
	}

	for (let delta = 1; result.length < count; delta++) {
		add(expected + delta);
		if (result.length >= count) {
			break;
		}
		add(expected - delta);
	}

	return result;
}
