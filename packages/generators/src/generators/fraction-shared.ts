import {
	type Fraction,
	formatFraction,
	fractionIsInteger,
	fractionsEqual,
	isReducedFraction,
	isValidFraction,
	simplifyFraction,
} from "../fractions";
import type { Rng } from "../rng";
import { numericDistractors } from "./shared";

export type FractionForm = "irredutivel" | "equivalente";

export function isAcceptedFraction(
	expected: Fraction,
	candidate: Fraction,
	form: FractionForm,
): boolean {
	if (!isValidFraction(candidate)) {
		return false;
	}
	if (form === "irredutivel" && !isReducedFraction(candidate)) {
		return false;
	}
	return fractionsEqual(candidate, expected);
}

export function integerDistractorsFromCandidates(
	expected: number,
	candidates: readonly number[],
	rng: Rng,
	count = 3,
	minValue = 0,
): number[] {
	const offsets = candidates
		.filter(
			(candidate) =>
				Number.isInteger(candidate) &&
				candidate >= minValue &&
				candidate !== expected,
		)
		.map((candidate) => candidate - expected);
	return numericDistractors(expected, rng, offsets, count, minValue);
}

export function fractionDistractors(
	expected: Fraction,
	candidates: readonly Fraction[],
	form: FractionForm,
	rng: Rng,
	count = 3,
): Fraction[] {
	const result: Fraction[] = [];
	const expectedCanonical = simplifyFraction(expected);
	const seenValues = new Set([formatFraction(expectedCanonical)]);
	let addedEquivalentNonReduced = false;

	const add = (candidate: Fraction) => {
		if (!isValidFraction(candidate) || fractionIsInteger(candidate)) {
			return;
		}
		if (fractionsEqual(candidate, expected)) {
			if (form === "equivalente" || isReducedFraction(candidate)) {
				return;
			}
			const key = formatFraction(candidate);
			if (
				addedEquivalentNonReduced ||
				result.some((item) => formatFraction(item) === key)
			) {
				return;
			}
			addedEquivalentNonReduced = true;
			result.push(candidate);
			return;
		}
		const canonical = simplifyFraction(candidate);
		const key = formatFraction(canonical);
		if (seenValues.has(key)) {
			return;
		}
		seenValues.add(key);
		result.push(canonical);
	};

	for (const candidate of rng.shuffle(candidates)) {
		add(candidate);
		if (result.length >= count) {
			return result;
		}
	}

	for (let delta = 1; result.length < count; delta++) {
		add({
			numerator: expected.numerator + delta,
			denominator: expected.denominator,
		});
		if (result.length >= count) {
			break;
		}
		add({
			numerator: expected.numerator,
			denominator: expected.denominator + delta,
		});
		if (result.length >= count) {
			break;
		}
		add({
			numerator: expected.numerator + delta,
			denominator: expected.denominator + delta,
		});
	}

	return result;
}
