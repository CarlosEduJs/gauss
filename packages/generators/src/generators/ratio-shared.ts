import { gcd } from "../fractions";
import type { Rng } from "../rng";

export interface Ratio {
	antecedent: number;
	consequent: number;
}

export function isValidRatio(ratio: Ratio): boolean {
	return (
		Number.isInteger(ratio.antecedent) &&
		Number.isInteger(ratio.consequent) &&
		ratio.antecedent > 0 &&
		ratio.consequent > 0
	);
}

export function formatRatio(ratio: Ratio): string {
	return `${ratio.antecedent}:${ratio.consequent}`;
}

export function simplifyRatio(ratio: Ratio): Ratio {
	const divisor = gcd(ratio.antecedent, ratio.consequent);
	return {
		antecedent: ratio.antecedent / divisor,
		consequent: ratio.consequent / divisor,
	};
}

export function ratiosEqual(left: Ratio, right: Ratio): boolean {
	return (
		left.antecedent * right.consequent === right.antecedent * left.consequent
	);
}

export function pickCoprimePair(
	rng: Rng,
	min: number,
	max: number,
): Ratio | null {
	for (let attempt = 0; attempt < 80; attempt++) {
		const antecedent = rng.int(min, max);
		const consequent = rng.int(min, max);
		if (antecedent !== consequent && gcd(antecedent, consequent) === 1) {
			return { antecedent, consequent };
		}
	}
	return null;
}

export function ratioDistractors(
	expected: Ratio,
	candidates: readonly Ratio[],
	rng: Rng,
	maxTerm = Number.POSITIVE_INFINITY,
	count = 3,
): string[] {
	const result: string[] = [];
	const seenFormatted = new Set<string>([formatRatio(expected)]);
	const seenCanonical = new Set<string>([formatRatio(simplifyRatio(expected))]);

	const add = (candidate: Ratio) => {
		if (
			!isValidRatio(candidate) ||
			candidate.antecedent > maxTerm ||
			candidate.consequent > maxTerm
		) {
			return;
		}
		if (ratiosEqual(candidate, expected)) {
			return;
		}
		const formatted = formatRatio(candidate);
		const canonical = formatRatio(simplifyRatio(candidate));
		if (seenFormatted.has(formatted) || seenCanonical.has(canonical)) {
			return;
		}
		seenFormatted.add(formatted);
		seenCanonical.add(canonical);
		result.push(formatted);
	};

	for (const candidate of rng.shuffle(candidates)) {
		add(candidate);
		if (result.length >= count) {
			return result;
		}
	}

	for (let delta = 1; result.length < count; delta++) {
		add({
			antecedent: expected.antecedent + delta,
			consequent: expected.consequent,
		});
		if (result.length >= count) {
			break;
		}
		add({
			antecedent: expected.antecedent,
			consequent: expected.consequent + delta,
		});
		if (result.length >= count) {
			break;
		}
		add({
			antecedent: Math.max(1, expected.antecedent - delta),
			consequent: expected.consequent,
		});
		if (result.length >= count) {
			break;
		}
		add({
			antecedent: expected.antecedent,
			consequent: Math.max(1, expected.consequent - delta),
		});
	}

	return result;
}
