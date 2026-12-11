import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import { formatFraction, parseFraction } from "./fractions";
import { GENERATOR_IDS, GENERATOR_NAMES, GENERATOR_SKILL } from "./ids";
import { LEVELS } from "./levels";
import { GENERATOR_REGISTRY, GENERATORS, getGenerator } from "./registry";
import { exerciseSchema } from "./schema";
import type { AnswerValue, ExerciseInstance } from "./types";

const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89];

const LOG_MODE = process.env.EXPECT_LOG ?? "all";
const MAX_MESSAGE = 50;

type LogContext = Record<string, unknown>;

type Matcher =
	| "toBe"
	| "toEqual"
	| "toBeDefined"
	| "toBeGreaterThan"
	| "toBeGreaterThanOrEqual"
	| "toBeLessThan"
	| "toHaveLength";

function errorInfo(error: unknown): { name: string; message: string } {
	if (error instanceof Error) {
		return {
			name: error.name,
			message: error.message.slice(0, MAX_MESSAGE),
		};
	}
	return { name: "Unknown", message: String(error).slice(0, MAX_MESSAGE) };
}

function emit(entry: Record<string, unknown>): void {
	if (LOG_MODE === "0") return;
	if (LOG_MODE === "fail" && entry.passed) return;
	console.log(
		JSON.stringify(entry, (_key, value) => {
			if (value === undefined) return null;
			if (value instanceof Error) return errorInfo(value);
			return value;
		}),
	);
}

function check(
	ctx: LogContext,
	assertion: string,
	actual: unknown,
	matcher: Matcher,
	expected?: unknown,
	negate = false,
): void {
	let failure: unknown;
	try {
		const base = expect(actual);
		const target = (negate ? base.not : base) as unknown as Record<
			Matcher,
			(arg?: unknown) => void
		>;
		if (matcher === "toBeDefined") {
			target.toBeDefined();
		} else {
			target[matcher](expected);
		}
	} catch (error) {
		failure = error;
		throw error;
	} finally {
		emit({
			...ctx,
			assertion,
			matcher: negate ? `not.${matcher}` : matcher,
			actual,
			expected,
			passed: failure === undefined,
			...(failure === undefined ? {} : { error: errorInfo(failure) }),
		});
	}
}

function checkThrows(
	ctx: LogContext,
	assertion: string,
	fn: () => unknown,
	shouldThrow: boolean,
	errorType?: new (...args: never[]) => Error,
): void {
	let thrown: unknown;
	try {
		fn();
	} catch (error) {
		thrown = error;
	}

	const rethrow = () => {
		if (thrown !== undefined) throw thrown;
	};

	let failure: unknown;
	try {
		if (!shouldThrow) {
			expect(rethrow).not.toThrow();
		} else if (errorType) {
			expect(rethrow).toThrow(errorType);
		} else {
			expect(rethrow).toThrow();
		}
	} catch (error) {
		failure = error;
		throw error;
	} finally {
		emit({
			...ctx,
			assertion,
			matcher: shouldThrow ? "toThrow" : "not.toThrow",
			actual: thrown === undefined ? "sem erro" : errorInfo(thrown),
			expected: shouldThrow ? (errorType?.name ?? "erro") : "sem erro",
			passed: failure === undefined,
			...(failure === undefined ? {} : { error: errorInfo(failure) }),
		});
	}
}

function asNumber(value: AnswerValue): number {
	if (typeof value === "number") {
		return value;
	}
	if (typeof value === "boolean" || Array.isArray(value)) {
		throw new TypeError(`Valor não numérico: ${String(value)}`);
	}
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) {
		throw new TypeError(`Valor não numérico: ${value}`);
	}
	return parsed;
}

function asNumberArray(value: AnswerValue): number[] {
	if (!Array.isArray(value)) {
		throw new TypeError("Esperava uma lista de números");
	}
	return value.map(asNumber);
}

function stringAnswer(value: AnswerValue): AnswerValue {
	return Array.isArray(value) ? value.map(String) : String(value);
}

function wrongAnswer(instance: ExerciseInstance): AnswerValue {
	const expected = instance.expected_answer;
	if (instance.answer_type === "fraction" && typeof expected === "string") {
		const fraction = parseFraction(expected);
		if (fraction !== null) {
			return formatFraction({
				numerator: fraction.numerator + 1,
				denominator: fraction.denominator,
			});
		}
	}
	if (instance.answer_type === "ratio" && typeof expected === "string") {
		const [left, right] = expected.split(":");
		const antecedent = Number(left);
		const consequent = Number(right);
		if (Number.isInteger(antecedent) && Number.isInteger(consequent)) {
			return `${antecedent + 1}:${consequent}`;
		}
	}
	if (
		instance.answer_type === "comparison_symbol" &&
		typeof expected === "string"
	) {
		return expected === "<" ? ">" : "<";
	}
	if (instance.answer_type === "representation") {
		return "9999";
	}
	if (instance.answer_type === "boolean") {
		return !expected;
	}
	if (instance.answer_type === "expression") {
		return "1 + 1 + 9999";
	}
	if (instance.challenge_type === "estimativa") {
		return asNumber(expected) * 10 + 1000;
	}
	if (Array.isArray(expected)) {
		return expected.map((atom, index) =>
			index === 0 ? asNumber(atom) + 1 : asNumber(atom),
		);
	}
	return asNumber(expected) + 1;
}

function numberParam(instance: ExerciseInstance, key: string): number {
	return Number(instance.parameters[key]);
}

describe("registro de geradores", () => {
	test("cobre todos os IDs declarados", () => {
		const base = { suite: "registro", test: "cobre todos os IDs" };

		check(
			base,
			"GENERATORS.length",
			GENERATORS,
			"toHaveLength",
			GENERATOR_IDS.length,
		);
		check(
			base,
			"ids ordenados",
			GENERATORS.map((generator) => generator.id).sort(),
			"toEqual",
			[...GENERATOR_IDS].sort(),
		);

		for (const id of GENERATOR_IDS) {
			const ctx = { ...base, generator: id };
			const generator = GENERATOR_REGISTRY[id];
			check(ctx, "registro[id] definido", generator, "toBeDefined");
			check(ctx, "id", generator.id, "toBe", id);
			check(ctx, "skillId", generator.skillId, "toBe", GENERATOR_SKILL[id]);
			check(ctx, "name", generator.name, "toBe", GENERATOR_NAMES[id]);
		}
	});
});

describe("geração", () => {
	test("é determinística para semente e sequência fixas", () => {
		for (const generator of GENERATORS) {
			for (const level of LEVELS) {
				const options = { seed: 987654, sequenceIndex: 4 };
				const ctx = {
					suite: "geração",
					test: "determinística",
					generator: generator.id,
					level,
					...options,
				};
				const first = generator.generate(level, options);
				const second = generator.generate(level, options);
				check(ctx, "duas gerações iguais", first, "toEqual", second);
			}
		}
	});

	test("produz exercícios válidos em todos os níveis", () => {
		for (const generator of GENERATORS) {
			for (const level of LEVELS) {
				for (const seed of SEEDS) {
					const sequenceIndex = seed % 7;
					const ctx = {
						suite: "geração",
						test: "exercícios válidos",
						generator: generator.id,
						level,
						seed,
						sequenceIndex,
					};
					const instance = generator.generate(level, { seed, sequenceIndex });

					checkThrows(
						ctx,
						"schema válido",
						() => exerciseSchema.parse(instance),
						false,
					);
					check(
						ctx,
						"generator_id",
						instance.generator_id,
						"toBe",
						generator.id,
					);
					check(ctx, "skill_id", instance.skill_id, "toBe", generator.skillId);
					check(ctx, "level", instance.level, "toBe", level);
					const expectedChallengeType =
						generator.id === "GER-DES-001"
							? "verdadeiro_ou_falso"
							: generator.id === "GER-DES-002"
								? "estimativa"
								: generator.id === "GER-DES-003"
									? "conta_reversa"
									: generator.id === "GER-DES-004"
										? "quebra_cabeca"
										: generator.id === "GER-DES-005"
											? "mercadinho"
											: generator.id === "GER-DES-006"
												? "sequencia"
												: "conta_direta";
					check(
						ctx,
						"challenge_type",
						instance.challenge_type,
						"toBe",
						expectedChallengeType,
					);
					check(
						ctx,
						"statement não vazio",
						instance.statement.length,
						"toBeGreaterThan",
						0,
					);
					check(
						ctx,
						"explanation não vazia",
						instance.explanation.length,
						"toBeGreaterThan",
						0,
					);
					check(
						ctx,
						"tem distratores",
						instance.distractors.length,
						"toBeGreaterThan",
						0,
					);

					check(
						{ ...ctx, answer: instance.expected_answer },
						"resposta esperada é aceita",
						isCorrectAnswer(instance, instance.expected_answer),
						"toBe",
						true,
					);

					const asString = stringAnswer(instance.expected_answer);
					check(
						{ ...ctx, answer: asString },
						"resposta em string é aceita",
						isCorrectAnswer(instance, asString),
						"toBe",
						true,
					);

					const wrong = wrongAnswer(instance);
					check(
						{ ...ctx, answer: wrong },
						"resposta errada é rejeitada",
						isCorrectAnswer(instance, wrong),
						"toBe",
						false,
					);

					instance.distractors.forEach((distractor, distractorIndex) => {
						check(
							{ ...ctx, distractorIndex, answer: distractor },
							"distrator é rejeitado",
							isCorrectAnswer(instance, distractor),
							"toBe",
							false,
						);
					});
				}
			}
		}
	});

	test("respeita as chaves recentes para evitar repetição", () => {
		for (const generator of GENERATORS) {
			for (const level of LEVELS) {
				for (const seed of SEEDS) {
					const ctx = {
						suite: "geração",
						test: "chaves recentes",
						generator: generator.id,
						level,
						seed,
						sequenceIndex: 2,
					};
					const first = generator.generate(level, { seed, sequenceIndex: 2 });
					const second = generator.generate(level, {
						seed,
						sequenceIndex: 2,
						recentKeys: [first.metadata.structure_key],
					});
					check(
						{ ...ctx, recentKey: first.metadata.structure_key },
						"structure_key diferente",
						second.metadata.structure_key,
						"toBe",
						first.metadata.structure_key,
						true,
					);
				}
			}
		}
	});

	test("rejeita opções inválidas", () => {
		const ctx = {
			suite: "geração",
			test: "opções inválidas",
			generator: "GER-ARI-001",
			level: "inicial",
		};
		const generator = getGenerator("GER-ARI-001");
		checkThrows(
			{ ...ctx, options: { seed: 1.5 } },
			"seed não inteira",
			() => generator.generate("inicial", { seed: 1.5 }),
			true,
			TypeError,
		);
		checkThrows(
			{ ...ctx, options: { seed: 1, sequenceIndex: -1 } },
			"sequenceIndex negativo",
			() => generator.generate("inicial", { seed: 1, sequenceIndex: -1 }),
			true,
			TypeError,
		);
	});
});

describe("invariantes aritméticos", () => {
	test("mantém o resultado coerente com os parâmetros", () => {
		for (const generator of GENERATORS) {
			for (const level of LEVELS) {
				for (const seed of SEEDS) {
					const instance = generator.generate(level, {
						seed,
						sequenceIndex: seed,
					});
					const ctx = {
						suite: "invariantes",
						test: "resultado coerente",
						generator: generator.id,
						level,
						seed,
						sequenceIndex: seed,
						parameters: instance.parameters,
					};

					switch (generator.id) {
						case "GER-ARI-001": {
							const parcels = instance.parameters.parcelas as number[];
							check(
								ctx,
								"soma das parcelas",
								instance.expected_answer,
								"toBe",
								parcels.reduce((total, value) => total + value, 0),
							);
							break;
						}
						case "GER-ARI-002": {
							check(
								ctx,
								"minuendo - subtraendo",
								instance.expected_answer,
								"toBe",
								numberParam(instance, "minuendo") -
									numberParam(instance, "subtraendo"),
							);
							break;
						}
						case "GER-ARI-003": {
							const factors = instance.parameters.fatores as number[];
							check(
								ctx,
								"produto dos fatores",
								instance.expected_answer,
								"toBe",
								factors.reduce((total, value) => total * value, 1),
							);
							break;
						}
						case "GER-ARI-004": {
							const dividend = numberParam(instance, "dividendo");
							const divisor = numberParam(instance, "divisor");
							const quotient = numberParam(instance, "quociente");
							const remainder = numberParam(instance, "resto");
							check(
								ctx,
								"dividendo = divisor * quociente + resto",
								dividend,
								"toBe",
								divisor * quotient + remainder,
							);
							check(ctx, "resto < divisor", remainder, "toBeLessThan", divisor);
							if (remainder === 0) {
								check(
									ctx,
									"answer_type exata",
									instance.answer_type,
									"toBe",
									"integer",
								);
								check(
									ctx,
									"resposta = quociente",
									instance.expected_answer,
									"toBe",
									quotient,
								);
							} else {
								check(
									ctx,
									"answer_type com resto",
									instance.answer_type,
									"toBe",
									"term_set",
								);
								check(
									ctx,
									"resposta = [quociente, resto]",
									asNumberArray(instance.expected_answer),
									"toEqual",
									[quotient, remainder],
								);
							}
							break;
						}
						case "GER-ARI-005": {
							const parts = asNumberArray(instance.expected_answer);
							const target = numberParam(instance, "numero_referencia");
							check(
								ctx,
								"quantidade de partes",
								parts,
								"toHaveLength",
								numberParam(instance, "qtd_partes"),
							);
							const type = instance.parameters.tipo;
							if (type === "multiplicativa") {
								check(
									ctx,
									"produto das partes = referência",
									parts.reduce((total, value) => total * value, 1),
									"toBe",
									target,
								);
							} else {
								check(
									ctx,
									"soma das partes = referência",
									parts.reduce((total, value) => total + value, 0),
									"toBe",
									target,
								);
							}
							break;
						}
						case "GER-ARI-006": {
							const left = numberParam(instance, "operando_esquerdo");
							const right = numberParam(instance, "operando_direito");
							const operation = instance.parameters.operacao;
							const expected =
								operation === "adicao"
									? left + right
									: operation === "subtracao"
										? left - right
										: left * right;
							check(
								{ ...ctx, operation },
								"resposta = operação aplicada",
								instance.expected_answer,
								"toBe",
								expected,
							);
							check(
								ctx,
								"resposta = parâmetro resultado",
								instance.expected_answer,
								"toBe",
								numberParam(instance, "resultado"),
							);
							break;
						}
						case "GER-ARI-007": {
							check(
								ctx,
								"resposta = parâmetro resultado",
								instance.expected_answer,
								"toBe",
								numberParam(instance, "resultado"),
							);
							check(
								ctx,
								"resposta não negativa",
								instance.expected_answer,
								"toBeGreaterThanOrEqual",
								0,
							);
							check(
								ctx,
								"permite_negativo desligado",
								instance.parameters.permite_negativo,
								"toBe",
								false,
							);
							const operations = numberParam(instance, "num_operacoes");
							const operands = numberParam(instance, "num_operandos");
							const levelProfile =
								level === "inicial" || level === "basico"
									? { minOperations: 2, minOperands: 3 }
									: level === "intermediario"
										? { minOperations: 3, minOperands: 4 }
										: level === "avancado"
											? { minOperations: 3, minOperands: 4 }
											: { minOperations: 4, minOperands: 5 };
							check(
								ctx,
								"mínimo de operações do nível",
								operations,
								"toBeGreaterThanOrEqual",
								levelProfile.minOperations,
							);
							check(
								ctx,
								"mínimo de operandos do nível",
								operands,
								"toBeGreaterThanOrEqual",
								levelProfile.minOperands,
							);
							break;
						}
					}
				}
			}
		}
	});
});
