import { type Fraction, simplifyFraction } from "./fractions";
import { formatNumber } from "./numbers";

export interface ScaledDecimal {
	units: number;
	scale: number;
}

export function pow10(exponent: number): number {
	return 10 ** exponent;
}

export function trimDecimal(decimal: ScaledDecimal): ScaledDecimal {
	let { units, scale } = decimal;
	while (scale > 0 && units % 10 === 0) {
		units /= 10;
		scale--;
	}
	return { units, scale };
}

export function decimalNumber(decimal: ScaledDecimal): number {
	const normalized = trimDecimal(decimal);
	return normalized.units / pow10(normalized.scale);
}

export function formatDecimal(decimal: ScaledDecimal): string {
	const normalized = trimDecimal(decimal);
	const factor = pow10(normalized.scale);
	const integer = Math.trunc(normalized.units / factor);
	const remainder = normalized.units - integer * factor;
	if (normalized.scale === 0) {
		return formatNumber(integer);
	}
	const fraction = remainder.toString().padStart(normalized.scale, "0");
	return `${formatNumber(integer)},${fraction}`;
}

export function numberToDecimal(
	value: number,
	maxScale = 4,
): ScaledDecimal | null {
	if (!Number.isFinite(value) || value < 0) {
		return null;
	}
	const text = value.toString();
	if (!/^\d+(?:\.\d+)?$/.test(text)) {
		return null;
	}
	const [integerPart, fractionPart = ""] = text.split(".");
	if (fractionPart.length > maxScale) {
		return null;
	}
	const units = Number(`${integerPart}${fractionPart}`);
	if (!Number.isSafeInteger(units)) {
		return null;
	}
	return trimDecimal({ units, scale: fractionPart.length });
}

export function scaleDecimal(
	decimal: ScaledDecimal,
	targetScale: number,
): number {
	if (targetScale < decimal.scale) {
		throw new RangeError("A escala de destino deve ser maior ou igual à atual");
	}
	return decimal.units * pow10(targetScale - decimal.scale);
}

export function sumDecimals(values: readonly ScaledDecimal[]): ScaledDecimal {
	const scale = Math.max(0, ...values.map((value) => value.scale));
	const units = values.reduce(
		(total, value) => total + scaleDecimal(value, scale),
		0,
	);
	return trimDecimal({ units, scale });
}

export function subtractDecimals(
	left: ScaledDecimal,
	right: ScaledDecimal,
): ScaledDecimal {
	const scale = Math.max(left.scale, right.scale);
	return trimDecimal({
		units: scaleDecimal(left, scale) - scaleDecimal(right, scale),
		scale,
	});
}

export function compareDecimals(
	left: ScaledDecimal,
	right: ScaledDecimal,
): number {
	const scale = Math.max(left.scale, right.scale);
	const leftUnits = scaleDecimal(left, scale);
	const rightUnits = scaleDecimal(right, scale);
	if (leftUnits === rightUnits) {
		return 0;
	}
	return leftUnits < rightUnits ? -1 : 1;
}

export function decimalsEqual(
	left: ScaledDecimal,
	right: ScaledDecimal,
): boolean {
	return compareDecimals(left, right) === 0;
}

export function decimalPlaces(decimal: ScaledDecimal): number {
	return trimDecimal(decimal).scale;
}

export function decimalHasInternalZero(decimal: ScaledDecimal): boolean {
	const normalized = trimDecimal(decimal);
	if (normalized.scale <= 1) {
		return false;
	}
	const fractionUnits = normalized.units % pow10(normalized.scale);
	const digits = fractionUnits.toString().padStart(normalized.scale, "0");
	return digits.slice(0, -1).includes("0");
}

export function isPlaceValueDecimal(decimal: ScaledDecimal): boolean {
	const normalized = trimDecimal(decimal);
	if (normalized.units <= 0) {
		return false;
	}
	const digits = normalized.units.toString();
	let nonZero = 0;
	for (const digit of digits) {
		if (digit !== "0") {
			nonZero++;
		}
	}
	return nonZero === 1;
}

export function shiftDecimal(
	decimal: ScaledDecimal,
	positions: number,
): ScaledDecimal {
	if (positions >= 0) {
		return trimDecimal({
			units: decimal.units * pow10(positions),
			scale: decimal.scale,
		});
	}
	return trimDecimal({
		units: decimal.units,
		scale: decimal.scale - positions,
	});
}

export function decimalToFraction(decimal: ScaledDecimal): Fraction {
	const normalized = trimDecimal(decimal);
	return simplifyFraction({
		numerator: normalized.units,
		denominator: pow10(normalized.scale),
	});
}

export function decimalScaleForDenominator(
	denominator: number,
	maxScale = 4,
): number | null {
	for (let scale = 0; scale <= maxScale; scale++) {
		if (pow10(scale) % denominator === 0) {
			return scale;
		}
	}
	return null;
}

export function fractionToDecimal(
	fraction: Fraction,
	maxScale = 4,
): ScaledDecimal | null {
	const reduced = simplifyFraction(fraction);
	const scale = decimalScaleForDenominator(reduced.denominator, maxScale);
	if (scale === null) {
		return null;
	}
	const factor = pow10(scale) / reduced.denominator;
	return trimDecimal({ units: reduced.numerator * factor, scale });
}
