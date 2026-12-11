import {
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	trimDecimal,
} from "../decimals";
import type { Rng } from "../rng";

export type DecimalZeroMode = "none" | "allow" | "internal" | "many_internal";

export function randomDecimal(
	rng: Rng,
	minInteger: number,
	maxInteger: number,
	minScale: number,
	maxScale: number,
	zeroMode: DecimalZeroMode = "allow",
): ScaledDecimal {
	const scale = rng.int(minScale, maxScale);
	const integer = rng.int(minInteger, maxInteger);
	const digits = Array.from({ length: scale }, () => rng.int(0, 9));

	if (zeroMode === "none") {
		for (let index = 0; index < digits.length; index++) {
			digits[index] = rng.int(1, 9);
		}
	}
	digits[scale - 1] = rng.int(1, 9);

	if (zeroMode === "internal" && scale >= 2) {
		digits[rng.int(0, scale - 2)] = 0;
	}
	if (zeroMode === "many_internal" && scale >= 2) {
		const positions = rng
			.shuffle(Array.from({ length: scale - 1 }, (_, index) => index))
			.slice(0, Math.min(2, scale - 1));
		for (const position of positions) {
			digits[position] = 0;
		}
	}

	const decimalUnits = digits.reduce(
		(total, digit, index) => total + digit * pow10(scale - index - 1),
		0,
	);
	return trimDecimal({
		units: integer * pow10(scale) + decimalUnits,
		scale,
	});
}

function decimalKey(decimal: ScaledDecimal): string {
	const normalized = trimDecimal(decimal);
	return `${normalized.units}:${normalized.scale}`;
}

export function decimalDistractors(
	expected: ScaledDecimal,
	candidates: readonly ScaledDecimal[],
	rng: Rng,
	count = 3,
): number[] {
	const result: ScaledDecimal[] = [];
	const seen = new Set([decimalKey(expected)]);

	const add = (candidate: ScaledDecimal) => {
		const normalized = trimDecimal(candidate);
		if (normalized.units < 0) {
			return;
		}
		const key = decimalKey(normalized);
		if (seen.has(key)) {
			return;
		}
		seen.add(key);
		result.push(normalized);
	};

	for (const candidate of rng.shuffle(candidates)) {
		add(candidate);
		if (result.length >= count) {
			return result.map(decimalNumber);
		}
	}

	for (let delta = 1; result.length < count; delta++) {
		add({ units: expected.units + delta, scale: expected.scale });
		if (result.length >= count) {
			break;
		}
		add({ units: expected.units - delta, scale: expected.scale });
		if (result.length >= count) {
			break;
		}
		add({ units: expected.units + delta * 10, scale: expected.scale });
	}

	return result.map(decimalNumber);
}

export function formatDecimalTerms(terms: readonly ScaledDecimal[]): string {
	return terms.map(formatDecimal).join(" + ");
}
