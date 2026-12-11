import {
	compareDecimals,
	decimalsEqual,
	numberToDecimal,
	type ScaledDecimal,
	trimDecimal,
} from "./decimals";
import {
	type Fraction,
	fractionsEqual,
	gcd,
	isReducedFraction,
	parseFraction,
} from "./fractions";
import { isPlaceValuePart, product, sum } from "./numbers";
import type { AnswerAtom, AnswerValue, ExerciseInstance } from "./types";

export function parseNumber(value: number | string): number | null {
	if (typeof value === "number") {
		return Number.isFinite(value) ? value : null;
	}

	let text = value.trim().replace(/\s+/g, "");
	if (text === "") {
		return null;
	}
	text = text.replace(/[−–—]/g, "-").replace(/^\+/, "");

	const hasComma = text.includes(",");
	const hasDot = text.includes(".");

	if (hasComma && hasDot) {
		if (text.lastIndexOf(",") > text.lastIndexOf(".")) {
			text = text.replace(/\./g, "").replace(",", ".");
		} else {
			text = text.replace(/,/g, "");
		}
	} else if (hasComma) {
		text = text.replace(",", ".");
	} else if (hasDot) {
		const parts = text.split(".");
		if (parts.length > 2 || /^\d{1,3}(\.\d{3})+$/.test(text)) {
			text = parts.join("");
		}
	}

	if (!/^-?\d+(\.\d+)?$/.test(text)) {
		return null;
	}
	const parsed = Number(text);
	return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeAnswerValue(value: AnswerValue): AnswerValue {
	if (Array.isArray(value)) {
		return value.map((atom) => normalizeAtom(atom));
	}
	return normalizeAtom(value);
}

function normalizeAtom(value: AnswerAtom): AnswerAtom {
	if (typeof value === "number" || typeof value === "boolean") {
		return value;
	}
	const parsed = parseNumber(value);
	return parsed === null ? value : parsed;
}

function answerAtomEqual(left: AnswerAtom, right: AnswerAtom): boolean {
	if (typeof left === "boolean" || typeof right === "boolean") {
		return left === right;
	}
	const leftNumber = typeof left === "number" ? left : parseNumber(left);
	const rightNumber = typeof right === "number" ? right : parseNumber(right);
	if (leftNumber !== null && rightNumber !== null) {
		return leftNumber === rightNumber;
	}
	return String(left).trim() === String(right).trim();
}

export function valuesEqual(left: AnswerValue, right: AnswerValue): boolean {
	const leftArray = Array.isArray(left);
	const rightArray = Array.isArray(right);
	if (leftArray || rightArray) {
		if (!leftArray || !rightArray || left.length !== right.length) {
			return false;
		}
		return left.every((atom, index) =>
			answerAtomEqual(atom, right[index] as AnswerAtom),
		);
	}
	return answerAtomEqual(left, right);
}

export function isCorrectAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	switch (true) {
		case exercise.generator_id === "GER-ARI-005":
			return validateDecompositionAnswer(exercise, raw);

		case exercise.generator_id === "GER-DEC-001" &&
			exercise.answer_type === "term_set":
			return validateDecimalDecompositionAnswer(exercise, raw);

		case exercise.answer_type === "decimal":
			return validateDecimalAnswer(exercise, raw);

		case exercise.answer_type === "fraction":
			return validateFractionAnswer(exercise, raw);

		case exercise.answer_type === "percentage":
			return validatePercentageAnswer(exercise, raw);

		case exercise.answer_type === "ratio":
			return validateRatioAnswer(exercise, raw);

		case exercise.answer_type === "representation":
			return validateRepresentationAnswer(exercise, raw);

		case exercise.answer_type === "comparison_symbol":
			return validateComparisonSymbolAnswer(exercise, raw);

		case exercise.answer_type === "boolean":
			return validateBooleanAnswer(exercise, raw);

		case exercise.challenge_type === "quebra_cabeca" &&
			exercise.answer_type === "expression":
			return validatePuzzleExpressionAnswer(exercise, raw);

		case exercise.challenge_type === "estimativa":
			return evaluateEstimationAccuracy(exercise, raw).correct;
	}

	const candidate = normalizeAnswerValue(raw);
	if (valuesEqual(normalizeAnswerValue(exercise.expected_answer), candidate)) {
		return true;
	}
	return exercise.accepted_answers.some((accepted) =>
		valuesEqual(normalizeAnswerValue(accepted), candidate),
	);
}

function validateFractionAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (typeof raw !== "string" || typeof exercise.expected_answer !== "string") {
		return false;
	}
	const candidate = parseFraction(raw);
	const expected = parseFraction(exercise.expected_answer);
	if (candidate === null || expected === null) {
		return false;
	}

	const form =
		exercise.parameters.forma_esperada === "irredutivel"
			? "irredutivel"
			: "equivalente";
	if (form === "irredutivel" && !isReducedFraction(candidate)) {
		return false;
	}
	if (fractionsEqual(candidate, expected)) {
		return true;
	}

	return exercise.accepted_answers.some((accepted) => {
		if (typeof accepted !== "string") {
			return false;
		}
		const fraction = parseFraction(accepted);
		return fraction !== null && fractionsEqual(candidate, fraction);
	});
}

function toNumberArray(value: AnswerValue): number[] | null {
	if (!Array.isArray(value)) {
		return null;
	}
	const result: number[] = [];
	for (const atom of value) {
		if (typeof atom === "boolean") {
			return null;
		}
		const parsed = typeof atom === "number" ? atom : parseNumber(atom);
		if (parsed === null) {
			return null;
		}
		result.push(parsed);
	}
	return result;
}

function validateDecompositionAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	const parts = toNumberArray(raw);
	if (parts === null) {
		return false;
	}
	const target = Number(exercise.parameters.numero_referencia);
	const expectedParts = Number(exercise.parameters.qtd_partes);
	const type = exercise.parameters.tipo;

	if (!Number.isFinite(target) || !Number.isInteger(expectedParts)) {
		return false;
	}
	if (
		parts.length !== expectedParts ||
		parts.some((part) => !Number.isFinite(part))
	) {
		return false;
	}

	switch (type) {
		case "posicional":
			return (
				parts.every((part) => isPlaceValuePart(part)) && sum(parts) === target
			);

		case "aditiva":
			return parts.every((part) => part >= 1) && sum(parts) === target;

		case "multiplicativa":
			return parts.every((part) => part >= 2) && product(parts) === target;

		default:
			return false;
	}
}

function decimalCandidates(value: AnswerAtom): number[] {
	if (typeof value === "boolean") {
		return [];
	}
	if (typeof value === "number") {
		return Number.isFinite(value) && value >= 0 ? [value] : [];
	}
	const candidates = new Set<number>();
	const parsed = parseNumber(value);
	if (parsed !== null && parsed >= 0) {
		candidates.add(parsed);
	}
	const text = value
		.trim()
		.replace(/\s+/g, "")
		.replace(/[−–—]/g, "-")
		.replace(/^\+/, "");
	if (!text.includes(",") && (text.match(/\./g) ?? []).length === 1) {
		const direct = Number(text);
		if (Number.isFinite(direct) && direct >= 0) {
			candidates.add(direct);
		}
	}
	return [...candidates];
}

function decimalAnswerMatches(expected: number, candidate: number): boolean {
	const expectedDecimal = numberToDecimal(expected, 4);
	const candidateDecimal = numberToDecimal(candidate, 4);
	return (
		expectedDecimal !== null &&
		candidateDecimal !== null &&
		decimalsEqual(expectedDecimal, candidateDecimal)
	);
}

function validateDecimalAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (Array.isArray(raw) || typeof exercise.expected_answer !== "number") {
		return false;
	}
	const candidates = decimalCandidates(raw);
	if (candidates.length === 0) {
		return false;
	}
	const expected = exercise.expected_answer;
	if (
		candidates.some((candidate) => decimalAnswerMatches(expected, candidate))
	) {
		return true;
	}
	return exercise.accepted_answers.some((accepted) => {
		if (Array.isArray(accepted) || typeof accepted !== "number") {
			return false;
		}
		return candidates.some((candidate) =>
			decimalAnswerMatches(accepted, candidate),
		);
	});
}

function decimalAtomCandidates(atom: AnswerAtom): ScaledDecimal[] {
	const result: ScaledDecimal[] = [];
	for (const candidate of decimalCandidates(atom)) {
		const decimal = numberToDecimal(candidate, 4);
		if (decimal !== null) {
			result.push(decimal);
		}
	}
	return result;
}

function matchDecimalMultiset(
	options: readonly ScaledDecimal[][],
	expected: readonly ScaledDecimal[],
	used: boolean[],
	index = 0,
): boolean {
	if (index === options.length) {
		return true;
	}
	const candidates = options[index] as ScaledDecimal[];
	for (let targetIndex = 0; targetIndex < expected.length; targetIndex++) {
		if (used[targetIndex]) {
			continue;
		}
		const target = expected[targetIndex] as ScaledDecimal;
		if (!candidates.some((candidate) => decimalsEqual(candidate, target))) {
			continue;
		}
		used[targetIndex] = true;
		if (matchDecimalMultiset(options, expected, used, index + 1)) {
			return true;
		}
		used[targetIndex] = false;
	}
	return false;
}

function validateDecimalDecompositionAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	const expected = toNumberArray(exercise.expected_answer);
	if (
		!Array.isArray(raw) ||
		expected === null ||
		raw.length !== expected.length
	) {
		return false;
	}
	const expectedDecimals: ScaledDecimal[] = [];
	for (const part of expected) {
		const decimal = numberToDecimal(part, 4);
		if (decimal === null) {
			return false;
		}
		expectedDecimals.push(decimal);
	}
	const options = raw.map(decimalAtomCandidates);
	if (options.some((candidates) => candidates.length === 0)) {
		return false;
	}
	return matchDecimalMultiset(
		options,
		expectedDecimals,
		expectedDecimals.map(() => false),
	);
}

const HUNDRED_DECIMAL: ScaledDecimal = { units: 100, scale: 0 };

function parsePercentage(raw: AnswerAtom): ScaledDecimal | null {
	if (typeof raw === "boolean") {
		return null;
	}
	let decimal: ScaledDecimal | null = null;
	if (typeof raw === "number") {
		decimal = numberToDecimal(raw, 4);
	} else {
		let text = raw.trim();
		if (text === "") {
			return null;
		}
		if (text.endsWith("%")) {
			text = text.slice(0, -1).trim();
		}
		if (text.includes("%")) {
			return null;
		}
		if (text.startsWith("+")) {
			text = text.slice(1).trim();
		}
		if (text === "" || text.includes("-")) {
			return null;
		}
		text = text.replace(/\s*([.,])\s*/g, "$1");
		const separators = (text.match(/[.,]/g) ?? []).length;
		if (separators > 1) {
			return null;
		}
		const normalized = text.replace(",", ".");
		if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
			return null;
		}
		const [integerPart, fractionPart = ""] = normalized.split(".");
		const trimmedFraction = fractionPart.replace(/0+$/, "");
		if (trimmedFraction.length > 4) {
			return null;
		}
		const units = Number(`${integerPart}${trimmedFraction}`);
		if (!Number.isSafeInteger(units)) {
			return null;
		}
		decimal = trimDecimal({ units, scale: trimmedFraction.length });
	}
	if (
		decimal === null ||
		decimal.units < 0 ||
		compareDecimals(decimal, HUNDRED_DECIMAL) > 0
	) {
		return null;
	}
	return decimal;
}

function validatePercentageAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (Array.isArray(raw) || typeof exercise.expected_answer !== "number") {
		return false;
	}
	const candidate = parsePercentage(raw);
	const expected = parsePercentage(exercise.expected_answer);
	if (candidate === null || expected === null) {
		return false;
	}
	if (decimalsEqual(candidate, expected)) {
		return true;
	}
	return exercise.accepted_answers.some((accepted) => {
		if (Array.isArray(accepted)) {
			return false;
		}
		const acceptedDecimal = parsePercentage(accepted);
		return (
			acceptedDecimal !== null && decimalsEqual(candidate, acceptedDecimal)
		);
	});
}

interface ParsedRatio {
	antecedent: number;
	consequent: number;
}

function parseRatio(raw: AnswerAtom): ParsedRatio | null {
	if (typeof raw !== "string") {
		return null;
	}
	const trimmed = raw.trim();
	const match = /^(\d+)\s*[:/]\s*(\d+)$/.exec(trimmed);
	if (match === null) {
		return null;
	}
	const antecedent = Number(match[1]);
	const consequent = Number(match[2]);
	if (
		!Number.isSafeInteger(antecedent) ||
		!Number.isSafeInteger(consequent) ||
		antecedent <= 0 ||
		consequent <= 0
	) {
		return null;
	}
	return { antecedent, consequent };
}

function ratiosEqual(left: ParsedRatio, right: ParsedRatio): boolean {
	return (
		left.antecedent * right.consequent === right.antecedent * left.consequent
	);
}

function validateRatioAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (Array.isArray(raw) || typeof exercise.expected_answer !== "string") {
		return false;
	}
	const candidate = parseRatio(raw);
	const expected = parseRatio(exercise.expected_answer);
	if (candidate === null || expected === null) {
		return false;
	}
	const form =
		exercise.parameters.forma_esperada === "irredutivel"
			? "irredutivel"
			: "equivalente";
	if (
		form === "irredutivel" &&
		gcd(candidate.antecedent, candidate.consequent) !== 1
	) {
		return false;
	}
	if (ratiosEqual(candidate, expected)) {
		return true;
	}
	return exercise.accepted_answers.some((accepted) => {
		if (Array.isArray(accepted)) {
			return false;
		}
		const parsed = parseRatio(accepted);
		return parsed !== null && ratiosEqual(candidate, parsed);
	});
}

function parseDecimalToFraction(
	text: string,
	extraScale: number,
): Fraction | null {
	const cleaned = text.replace(/\s*([.,])\s*/g, "$1");
	const separators = (cleaned.match(/[.,]/g) ?? []).length;
	if (separators > 1) {
		return null;
	}
	const normalized = cleaned.replace(",", ".");
	if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
		return null;
	}
	const [integerPart, fractionPart = ""] = normalized.split(".");
	const trimmedFraction = fractionPart.replace(/0+$/, "");
	if (trimmedFraction.length > 6) {
		return null;
	}
	const numerator = Number(`${integerPart}${trimmedFraction}`);
	const denominator = 10 ** (trimmedFraction.length + extraScale);
	if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator)) {
		return null;
	}
	return { numerator, denominator };
}

function parseRepresentation(raw: AnswerAtom): Fraction | null {
	if (typeof raw === "boolean") {
		return null;
	}
	if (typeof raw === "number") {
		if (!Number.isFinite(raw) || raw < 0) {
			return null;
		}
		return parseDecimalToFraction(raw.toString(), 0);
	}
	let text = raw.trim();
	if (text === "" || text.includes("-")) {
		return null;
	}
	if (text.startsWith("+")) {
		text = text.slice(1).trim();
	}
	if (text === "") {
		return null;
	}
	if (text.endsWith("%")) {
		const withoutPercent = text.slice(0, -1).trim();
		if (withoutPercent.includes("%")) {
			return null;
		}
		return parseDecimalToFraction(withoutPercent, 2);
	}
	if (text.includes("%")) {
		return null;
	}
	if (text.includes("/") || text.includes("⁄")) {
		return parseFraction(text);
	}
	return parseDecimalToFraction(text, 0);
}

function validateRepresentationAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (Array.isArray(raw) || Array.isArray(exercise.expected_answer)) {
		return false;
	}
	const candidate = parseRepresentation(raw);
	const expected = parseRepresentation(exercise.expected_answer);
	if (candidate === null || expected === null) {
		return false;
	}
	if (fractionsEqual(candidate, expected)) {
		return true;
	}
	return exercise.accepted_answers.some((accepted) => {
		if (Array.isArray(accepted)) {
			return false;
		}
		const parsed = parseRepresentation(accepted);
		return parsed !== null && fractionsEqual(candidate, parsed);
	});
}

function validateComparisonSymbolAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (typeof raw !== "string" || typeof exercise.expected_answer !== "string") {
		return false;
	}
	const symbol = raw.trim();
	if (symbol !== "<" && symbol !== ">" && symbol !== "=") {
		return false;
	}
	return symbol === exercise.expected_answer.trim();
}

function parseBooleanAtom(raw: AnswerAtom): boolean | null {
	if (typeof raw === "boolean") {
		return raw;
	}
	if (typeof raw !== "string") {
		return null;
	}
	const normalized = raw.trim().toLowerCase();
	if (
		normalized === "true" ||
		normalized === "verdadeiro" ||
		normalized === "v"
	) {
		return true;
	}
	if (normalized === "false" || normalized === "falso" || normalized === "f") {
		return false;
	}
	return null;
}

function validateBooleanAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (Array.isArray(raw) || Array.isArray(exercise.expected_answer)) {
		return false;
	}
	const candidate = parseBooleanAtom(raw);
	const expected = parseBooleanAtom(exercise.expected_answer);
	return candidate !== null && expected !== null && candidate === expected;
}

type ExprToken =
	| { kind: "num"; value: number }
	| { kind: "op"; value: "+" | "-" | "*" | "/" }
	| { kind: "lparen" }
	| { kind: "rparen" };

function tokenizeExpression(expr: string): ExprToken[] | null {
	const normalized = expr
		.replace(/−/g, "-")
		.replace(/×/g, "*")
		.replace(/÷/g, "/");
	const tokens: ExprToken[] = [];
	let index = 0;
	while (index < normalized.length) {
		const ch = normalized[index] as string;
		if (/\s/.test(ch)) {
			index++;
			continue;
		}
		if (/\d/.test(ch)) {
			let end = index;
			while (end < normalized.length && /\d/.test(normalized[end] as string)) {
				end++;
			}
			const value = Number(normalized.slice(index, end));
			if (!Number.isSafeInteger(value)) {
				return null;
			}
			tokens.push({ kind: "num", value });
			index = end;
			continue;
		}
		if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
			tokens.push({ kind: "op", value: ch });
			index++;
			continue;
		}
		if (ch === "(") {
			tokens.push({ kind: "lparen" });
			index++;
			continue;
		}
		if (ch === ")") {
			tokens.push({ kind: "rparen" });
			index++;
			continue;
		}
		return null;
	}
	return tokens;
}

function evaluateTokens(tokens: readonly ExprToken[]): number | null {
	let pos = 0;

	function parseExpr(): number | null {
		let left = parseTerm();
		if (left === null) return null;
		while (pos < tokens.length) {
			const tok = tokens[pos];
			if (tok?.kind !== "op" || (tok.value !== "+" && tok.value !== "-")) {
				break;
			}
			pos++;
			const right = parseTerm();
			if (right === null) return null;
			left = tok.value === "+" ? left + right : left - right;
		}
		return left;
	}

	function parseTerm(): number | null {
		let left = parseFactor();
		if (left === null) return null;
		while (pos < tokens.length) {
			const tok = tokens[pos];
			if (tok?.kind !== "op" || (tok.value !== "*" && tok.value !== "/")) {
				break;
			}
			pos++;
			const right = parseFactor();
			if (right === null) return null;
			if (tok.value === "/") {
				if (right === 0) return null;
				left = left / right;
			} else {
				left = left * right;
			}
		}
		return left;
	}

	function parseFactor(): number | null {
		const tok = tokens[pos];
		if (!tok) return null;
		if (tok.kind === "num") {
			pos++;
			return tok.value;
		}
		if (tok.kind === "lparen") {
			pos++;
			const inner = parseExpr();
			if (inner === null || tokens[pos]?.kind !== "rparen") {
				return null;
			}
			pos++;
			return inner;
		}
		return null;
	}

	const result = parseExpr();
	if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
		return null;
	}
	return result;
}

function validatePuzzleExpressionAnswer(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): boolean {
	if (typeof raw !== "string") {
		return false;
	}
	const allowed = exercise.parameters.numeros;
	const target = exercise.parameters.alvo;
	if (!Array.isArray(allowed) || typeof target !== "number") {
		return false;
	}
	const tokens = tokenizeExpression(raw);
	if (tokens === null) {
		return false;
	}
	const usedNumbers = tokens
		.filter((t): t is { kind: "num"; value: number } => t.kind === "num")
		.map((t) => t.value)
		.sort((a, b) => a - b);
	const expectedNumbers = allowed.map(Number).sort((a, b) => a - b);
	if (usedNumbers.length !== expectedNumbers.length) {
		return false;
	}
	for (let i = 0; i < usedNumbers.length; i++) {
		if (usedNumbers[i] !== expectedNumbers[i]) {
			return false;
		}
	}
	const evaluated = evaluateTokens(tokens);
	return evaluated !== null && Math.abs(evaluated - target) < 1e-9;
}

export interface EstimationEvaluation {
	correct: boolean;
	accuracy: number;
}

export function evaluateEstimationAccuracy(
	exercise: ExerciseInstance,
	raw: AnswerValue,
): EstimationEvaluation {
	if (Array.isArray(raw) || typeof raw === "boolean") {
		return { correct: false, accuracy: 0 };
	}
	const guess = typeof raw === "number" ? raw : parseNumber(raw);
	const exact = Number(
		exercise.parameters.valor_exato ?? exercise.expected_answer,
	);
	const tolerance = Number(exercise.parameters.tolerancia ?? 0);
	if (
		guess === null ||
		!Number.isFinite(exact) ||
		!Number.isFinite(tolerance) ||
		tolerance <= 0
	) {
		return { correct: false, accuracy: 0 };
	}
	const distance = Math.abs(guess - exact);
	const accuracy = Math.max(0, Math.min(1, 1 - distance / tolerance));
	return {
		correct: accuracy >= 0.5,
		accuracy,
	};
}
