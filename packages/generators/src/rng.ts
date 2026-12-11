function mix(hash: number, value: number): number {
	let current = value >>> 0;
	let result = hash;
	for (let index = 0; index < 4; index++) {
		result ^= current & 0xff;
		result = Math.imul(result, 0x01000193);
		current >>>= 8;
	}
	return result >>> 0;
}

export function hash32(...values: readonly (number | string)[]): number {
	let hash = 0x811c9dc5;
	for (const value of values) {
		if (typeof value === "string") {
			for (let index = 0; index < value.length; index++) {
				hash = mix(hash, value.charCodeAt(index));
			}
		} else {
			hash = mix(hash, value);
		}
	}
	return hash >>> 0;
}

export function deriveSeed(
	seedBase: number,
	generatorId: string,
	sequenceIndex: number,
): number {
	return hash32(seedBase, generatorId, sequenceIndex);
}

export class Rng {
	private state: number;

	constructor(seed: number) {
		this.state = seed >>> 0;
	}

	next(): number {
		this.state = (this.state + 0x6d2b79f5) | 0;
		let value = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	}

	int(min: number, max: number): number {
		if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
			throw new RangeError(`Faixa inteira inválida: [${min}, ${max}]`);
		}
		return min + Math.floor(this.next() * (max - min + 1));
	}

	pick<T>(items: readonly T[]): T {
		if (items.length === 0) {
			throw new RangeError("Não é possível sortear de uma lista vazia");
		}
		return items[this.int(0, items.length - 1)] as T;
	}

	chance(probability = 0.5): boolean {
		return this.next() < probability;
	}

	shuffle<T>(items: readonly T[]): T[] {
		const result = [...items];
		for (let index = result.length - 1; index > 0; index--) {
			const swapIndex = this.int(0, index);
			const current = result[index] as T;
			result[index] = result[swapIndex] as T;
			result[swapIndex] = current;
		}
		return result;
	}
}
