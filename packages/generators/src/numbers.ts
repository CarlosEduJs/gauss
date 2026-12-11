export function digitsOf(value: number): number {
	return Math.abs(Math.trunc(value)).toString().length;
}

export function sum(values: readonly number[]): number {
	return values.reduce((total, value) => total + value, 0);
}

export function product(values: readonly number[]): number {
	return values.reduce((total, value) => total * value, 1);
}

export function formatNumber(value: number): string {
	const sign = value < 0 ? "-" : "";
	const absolute = Math.abs(value);
	const [integerRaw, decimal] = absolute.toString().split(".");
	const integer = (integerRaw ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	return decimal ? `${sign}${integer},${decimal}` : `${sign}${integer}`;
}

export function countAdditionRegroups(values: readonly number[]): number {
	const maxDigits = Math.max(0, ...values.map(digitsOf));
	let carry = 0;
	let count = 0;
	for (let position = 0; position <= maxDigits; position++) {
		const place = 10 ** position;
		let column = carry;
		for (const value of values) {
			column += Math.floor(value / place) % 10;
		}
		const nextCarry = Math.floor(column / 10);
		if (nextCarry > 0) {
			count++;
		}
		carry = nextCarry;
	}
	return count;
}

export function countSubtractionRegroups(
	minuendo: number,
	subtraendo: number,
): number {
	let left = minuendo;
	let right = subtraendo;
	let borrow = 0;
	let count = 0;
	while (left > 0 || right > 0) {
		const leftDigit = (left % 10) - borrow;
		const rightDigit = right % 10;
		if (leftDigit < rightDigit) {
			borrow = 1;
			count++;
		} else {
			borrow = 0;
		}
		left = Math.floor(left / 10);
		right = Math.floor(right / 10);
	}
	return count;
}

export function isPlaceValuePart(value: number): boolean {
	if (!Number.isInteger(value) || value <= 0) {
		return false;
	}
	const magnitude = 10 ** Math.floor(Math.log10(value));
	const digit = value / magnitude;
	return Number.isInteger(digit) && digit >= 1 && digit <= 9;
}

export function clampInt(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function isNearBase(
	value: number,
	base: number,
	maxDistance: number,
): boolean {
	return Math.abs(value - base) <= maxDistance;
}

export function randomPartition(
	rng: { int(min: number, max: number): number },
	total: number,
	parts: number,
): number[] | null {
	if (parts < 1 || total < parts) {
		return null;
	}
	if (parts === 1) {
		return [total];
	}
	const cuts = new Set<number>();
	while (cuts.size < parts - 1) {
		cuts.add(rng.int(1, total - 1));
	}
	const ordered = [...cuts].sort((left, right) => left - right);
	const result: number[] = [];
	let previous = 0;
	for (const cut of ordered) {
		result.push(cut - previous);
		previous = cut;
	}
	result.push(total - previous);
	return result;
}
