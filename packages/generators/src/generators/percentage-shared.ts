import {
	compareDecimals,
	decimalNumber,
	decimalScaleForDenominator,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
	trimDecimal,
} from "../decimals";
import { magnitudeScore } from "../difficulty";
import { type Fraction, simplifyFraction } from "../fractions";
import type { Rng } from "../rng";
import type { DifficultyDimension } from "../types";

export const HUNDRED_PERCENT: ScaledDecimal = { units: 100, scale: 0 };

export function decimalKey(decimal: ScaledDecimal): string {
	const normalized = trimDecimal(decimal);
	return `${normalized.units}:${normalized.scale}`;
}

export function formatPercentage(decimal: ScaledDecimal): string {
	return `${formatDecimal(decimal)}%`;
}

export function isValidPercentage(
	decimal: ScaledDecimal,
	maxScale = 2,
	allowHundred = true,
): boolean {
	const normalized = trimDecimal(decimal);
	if (normalized.units <= 0 || normalized.scale > maxScale) {
		return false;
	}
	const comparison = compareDecimals(normalized, HUNDRED_PERCENT);
	return allowHundred ? comparison <= 0 : comparison < 0;
}

export function percentageToDecimal(percent: ScaledDecimal): ScaledDecimal {
	return shiftDecimal(trimDecimal(percent), -2);
}

export function decimalToPercentage(decimal: ScaledDecimal): ScaledDecimal {
	return shiftDecimal(trimDecimal(decimal), 2);
}

export function percentageToFraction(percent: ScaledDecimal): Fraction {
	const normalized = trimDecimal(percent);
	return simplifyFraction({
		numerator: normalized.units,
		denominator: pow10(2 + normalized.scale),
	});
}

export function fractionToPercentage(
	fraction: Fraction,
	maxPercentScale: number,
): ScaledDecimal | null {
	const reduced = simplifyFraction(fraction);
	const scale = decimalScaleForDenominator(
		reduced.denominator,
		2 + maxPercentScale,
	);
	if (scale === null) {
		return null;
	}
	const factor = pow10(scale) / reduced.denominator;
	const decimal = trimDecimal({
		units: reduced.numerator * factor,
		scale,
	});
	const percent = decimalToPercentage(decimal);
	return isValidPercentage(percent, maxPercentScale, false) ? percent : null;
}

export function computePercentageOfQuantity(
	percent: ScaledDecimal,
	quantity: number,
	maxResultScale = 4,
): ScaledDecimal | null {
	if (!Number.isInteger(quantity) || quantity <= 0) {
		return null;
	}
	const normalized = trimDecimal(percent);
	const productUnits = normalized.units * quantity;
	if (!Number.isSafeInteger(productUnits)) {
		return null;
	}
	const result = trimDecimal({
		units: productUnits,
		scale: 2 + normalized.scale,
	});
	if (result.units <= 0 || result.scale > maxResultScale) {
		return null;
	}
	return result;
}

export function percentageMagnitudeScore(
	decimal: ScaledDecimal,
): DifficultyDimension {
	return magnitudeScore(trimDecimal(decimal).units);
}

export function randomIntegerPercentage(
	rng: Rng,
	min: number,
	max: number,
	step: number,
): ScaledDecimal {
	const minStep = Math.ceil(min / step);
	const maxStep = Math.floor(max / step);
	const value = rng.int(minStep, maxStep) * step;
	return { units: value, scale: 0 };
}

export function randomScaledPercentage(
	rng: Rng,
	maxScale: number,
	allowHundred = true,
): ScaledDecimal {
	const scale = rng.int(0, maxScale);
	const factor = pow10(scale);
	const maxUnits = allowHundred ? 100 * factor : 100 * factor - 1;
	const minUnits = 1 * factor;
	const units = rng.int(minUnits, maxUnits);
	return trimDecimal({ units, scale });
}

export function percentageDistractors(
	expected: ScaledDecimal,
	candidates: readonly ScaledDecimal[],
	rng: Rng,
	maxScale = 2,
	count = 3,
): number[] {
	const result: ScaledDecimal[] = [];
	const seen = new Set([decimalKey(expected)]);

	const add = (candidate: ScaledDecimal) => {
		const normalized = trimDecimal(candidate);
		if (
			normalized.units <= 0 ||
			normalized.scale > maxScale ||
			compareDecimals(normalized, HUNDRED_PERCENT) > 0
		) {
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

	const normalizedExpected = trimDecimal(expected);
	for (let delta = 1; result.length < count; delta++) {
		add({
			units: normalizedExpected.units + delta * pow10(normalizedExpected.scale),
			scale: normalizedExpected.scale,
		});
		if (result.length >= count) {
			break;
		}
		add({
			units: normalizedExpected.units - delta * pow10(normalizedExpected.scale),
			scale: normalizedExpected.scale,
		});
		if (result.length >= count) {
			break;
		}
		add({
			units: normalizedExpected.units + delta,
			scale: normalizedExpected.scale,
		});
		if (result.length >= count) {
			break;
		}
		add({
			units: normalizedExpected.units - delta,
			scale: normalizedExpected.scale,
		});
	}

	return result.map(decimalNumber);
}
