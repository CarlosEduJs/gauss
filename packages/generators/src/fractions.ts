export interface Fraction {
	numerator: number;
	denominator: number;
}

export function gcd(left: number, right: number): number {
	let a = Math.abs(Math.trunc(left));
	let b = Math.abs(Math.trunc(right));
	while (b !== 0) {
		const remainder = a % b;
		a = b;
		b = remainder;
	}
	return a;
}

export function isValidFraction(fraction: Fraction): boolean {
	return (
		Number.isSafeInteger(fraction.numerator) &&
		Number.isSafeInteger(fraction.denominator) &&
		fraction.numerator > 0 &&
		fraction.denominator > 0
	);
}

export function simplifyFraction(fraction: Fraction): Fraction {
	if (fraction.denominator === 0) {
		throw new RangeError("O denominador não pode ser zero");
	}
	const sign = fraction.denominator < 0 ? -1 : 1;
	const numerator = fraction.numerator * sign;
	const denominator = fraction.denominator * sign;
	const divisor = gcd(numerator, denominator);
	return {
		numerator: numerator / divisor,
		denominator: denominator / divisor,
	};
}

export function isReducedFraction(fraction: Fraction): boolean {
	return (
		isValidFraction(fraction) &&
		gcd(fraction.numerator, fraction.denominator) === 1
	);
}

export function fractionIsInteger(fraction: Fraction): boolean {
	return fraction.numerator % fraction.denominator === 0;
}

export function formatFraction(fraction: Fraction): string {
	return `${fraction.numerator}/${fraction.denominator}`;
}

export function parseFraction(value: string): Fraction | null {
	const trimmed = value.trim();
	if (trimmed === "") {
		return null;
	}
	if (/^\d+\s+\d+\s*[/⁄]\s*\d+$/.test(trimmed)) {
		return null;
	}
	const normalized = trimmed.replace(/\s+/g, "").replace(/⁄/g, "/");
	const match = /^(\d+)\/(\d+)$/.exec(normalized);
	if (match === null) {
		return null;
	}
	const numerator = Number(match[1]);
	const denominator = Number(match[2]);
	const fraction = { numerator, denominator };
	return isValidFraction(fraction) ? fraction : null;
}

export function fractionsEqual(left: Fraction, right: Fraction): boolean {
	return (
		left.numerator * right.denominator === right.numerator * left.denominator
	);
}

export function compareFractions(left: Fraction, right: Fraction): number {
	const leftProduct = left.numerator * right.denominator;
	const rightProduct = right.numerator * left.denominator;
	if (leftProduct === rightProduct) {
		return 0;
	}
	return leftProduct < rightProduct ? -1 : 1;
}

export function fractionValue(fraction: Fraction): number {
	return fraction.numerator / fraction.denominator;
}
