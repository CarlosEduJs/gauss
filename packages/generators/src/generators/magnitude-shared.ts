import {
	decimalToFraction,
	formatDecimal,
	fractionToDecimal,
	pow10,
	type ScaledDecimal,
	trimDecimal,
} from "../decimals";
import {
	type Fraction,
	formatFraction,
	fractionIsInteger,
	gcd,
	simplifyFraction,
} from "../fractions";
import { formatNumber } from "../numbers";
import type { Rng } from "../rng";
import {
	decimalToPercentage,
	formatPercentage,
	fractionToPercentage,
	percentageToFraction,
} from "./percentage-shared";

export type RepresentationFormat =
	| "inteiro"
	| "decimal"
	| "fracao"
	| "porcentagem";

export interface RepresentedValue {
	format: RepresentationFormat;
	display: string;
	rational: Fraction;
}

export interface RepresentationConstraints {
	denominators: readonly number[] | null;
	minDenominator: number;
	maxDenominator: number;
	minDecimalScale: number;
	maxDecimalScale: number;
	percentStep: number | null;
	minPercent: number;
	maxPercent: number;
	maxPercentScale: number;
	allowGreaterThanOne: boolean;
}

export function compareRationals(left: Fraction, right: Fraction): number {
	const diff =
		left.numerator * right.denominator - right.numerator * left.denominator;
	if (diff === 0) {
		return 0;
	}
	return diff < 0 ? -1 : 1;
}

export function rationalKey(fraction: Fraction): string {
	const reduced = simplifyFraction(fraction);
	return `${reduced.numerator}/${reduced.denominator}`;
}

export function rationalMagnitude(fraction: Fraction): number {
	return Math.max(fraction.numerator, fraction.denominator);
}

export function formatRationalComparisonValue(fraction: Fraction): string {
	const reduced = simplifyFraction(fraction);
	const decimal = fractionToDecimal(reduced, 3);
	if (decimal !== null) {
		return formatDecimal(decimal);
	}
	return formatFraction(reduced);
}

export function representRationalInFormat(
	rational: Fraction,
	format: RepresentationFormat,
	constraints: RepresentationConstraints,
): RepresentedValue | null {
	const reduced = simplifyFraction(rational);
	if (reduced.numerator <= 0 || reduced.denominator <= 0) {
		return null;
	}
	if (
		!constraints.allowGreaterThanOne &&
		reduced.numerator >= reduced.denominator
	) {
		return null;
	}

	switch (format) {
		case "inteiro": {
			if (!fractionIsInteger(reduced)) {
				return null;
			}
			const value = reduced.numerator / reduced.denominator;
			if (value < 1 || value > 2) {
				return null;
			}
			return {
				format,
				display: formatNumber(value),
				rational: reduced,
			};
		}
		case "decimal": {
			if (fractionIsInteger(reduced)) {
				return null;
			}
			const decimal = fractionToDecimal(reduced, constraints.maxDecimalScale);
			if (
				decimal === null ||
				decimal.scale < constraints.minDecimalScale ||
				decimal.scale > constraints.maxDecimalScale
			) {
				return null;
			}
			return {
				format,
				display: formatDecimal(decimal),
				rational: reduced,
			};
		}
		case "fracao": {
			if (fractionIsInteger(reduced)) {
				return null;
			}
			if (constraints.denominators !== null) {
				if (!constraints.denominators.includes(reduced.denominator)) {
					return null;
				}
			} else if (
				reduced.denominator < constraints.minDenominator ||
				reduced.denominator > constraints.maxDenominator
			) {
				return null;
			}
			return {
				format,
				display: formatFraction(reduced),
				rational: reduced,
			};
		}
		case "porcentagem": {
			const percent = fractionToPercentage(
				reduced,
				constraints.maxPercentScale,
			);
			if (percent === null) {
				// fractionToPercentage rejects >= 100%, so handle >= 100% when allowed
				if (!constraints.allowGreaterThanOne) {
					return null;
				}
				const decimal = fractionToDecimal(
					reduced,
					2 + constraints.maxPercentScale,
				);
				if (decimal === null) {
					return null;
				}
				const scaledPercent = decimalToPercentage(decimal);
				const numeric = scaledPercent.units / pow10(scaledPercent.scale);
				if (
					scaledPercent.scale > constraints.maxPercentScale ||
					numeric < constraints.minPercent ||
					numeric > constraints.maxPercent
				) {
					return null;
				}
				if (
					constraints.percentStep !== null &&
					(scaledPercent.scale > 0 ||
						scaledPercent.units % constraints.percentStep !== 0)
				) {
					return null;
				}
				return {
					format,
					display: formatPercentage(scaledPercent),
					rational: reduced,
				};
			}
			const numeric = percent.units / pow10(percent.scale);
			if (
				numeric < constraints.minPercent ||
				numeric > constraints.maxPercent
			) {
				return null;
			}
			if (
				constraints.percentStep !== null &&
				(percent.scale > 0 || percent.units % constraints.percentStep !== 0)
			) {
				return null;
			}
			return {
				format,
				display: formatPercentage(percent),
				rational: reduced,
			};
		}
	}
}

export function generateRepresentedValue(
	rng: Rng,
	format: RepresentationFormat,
	constraints: RepresentationConstraints,
): RepresentedValue | null {
	switch (format) {
		case "inteiro": {
			const value = constraints.allowGreaterThanOne ? rng.int(1, 2) : 1;
			return {
				format,
				display: formatNumber(value),
				rational: { numerator: value, denominator: 1 },
			};
		}
		case "decimal": {
			const scale = rng.int(
				constraints.minDecimalScale,
				constraints.maxDecimalScale,
			);
			const factor = pow10(scale);
			const maxInt = constraints.allowGreaterThanOne ? 1 : 0;
			const integer = rng.int(0, maxInt);
			const fractionUnits = rng.int(1, factor - 1);
			const decimal: ScaledDecimal = trimDecimal({
				units: integer * factor + fractionUnits,
				scale,
			});
			if (decimal.scale < constraints.minDecimalScale) {
				return null;
			}
			return {
				format,
				display: formatDecimal(decimal),
				rational: decimalToFraction(decimal),
			};
		}
		case "fracao": {
			const denominator =
				constraints.denominators !== null
					? rng.pick(constraints.denominators)
					: rng.int(constraints.minDenominator, constraints.maxDenominator);
			const maxNumerator = constraints.allowGreaterThanOne
				? Math.floor(denominator * 1.8)
				: denominator - 1;
			if (maxNumerator < 1) {
				return null;
			}
			for (let attempt = 0; attempt < 40; attempt++) {
				const numerator = rng.int(1, maxNumerator);
				if (numerator % denominator === 0) {
					continue;
				}
				if (gcd(numerator, denominator) === 1) {
					const rational = { numerator, denominator };
					return {
						format,
						display: formatFraction(rational),
						rational,
					};
				}
			}
			return null;
		}
		case "porcentagem": {
			let percent: ScaledDecimal;
			if (constraints.percentStep !== null) {
				const minStep = Math.ceil(
					constraints.minPercent / constraints.percentStep,
				);
				const maxStep = Math.floor(
					constraints.maxPercent / constraints.percentStep,
				);
				if (minStep > maxStep) {
					return null;
				}
				percent = {
					units: rng.int(minStep, maxStep) * constraints.percentStep,
					scale: 0,
				};
			} else {
				const scale = rng.int(0, constraints.maxPercentScale);
				const factor = pow10(scale);
				const units = rng.int(
					constraints.minPercent * factor,
					constraints.maxPercent * factor,
				);
				percent = trimDecimal({ units, scale });
			}
			return {
				format,
				display: formatPercentage(percent),
				rational: percentageToFraction(percent),
			};
		}
	}
}
