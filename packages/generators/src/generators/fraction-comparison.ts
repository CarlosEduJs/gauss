import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import {
	compareFractions,
	type Fraction,
	formatFraction,
	fractionsEqual,
	gcd,
	simplifyFraction,
} from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";

type Criterion =
	| "mesmo_denominador"
	| "mesmo_numerador"
	| "produtos_cruzados"
	| "um_meio";
type Target = "maior" | "menor";

interface Profile {
	minDenominator: number;
	maxDenominator: number;
	allowImproper: boolean;
	criteria: readonly Criterion[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minDenominator: 5,
		maxDenominator: 10,
		allowImproper: false,
		criteria: ["mesmo_denominador"],
	},
	basico: {
		minDenominator: 2,
		maxDenominator: 12,
		allowImproper: false,
		criteria: ["mesmo_numerador"],
	},
	intermediario: {
		minDenominator: 3,
		maxDenominator: 20,
		allowImproper: false,
		criteria: ["produtos_cruzados"],
	},
	avancado: {
		minDenominator: 4,
		maxDenominator: 50,
		allowImproper: false,
		criteria: ["produtos_cruzados", "um_meio"],
	},
	superior: {
		minDenominator: 5,
		maxDenominator: 100,
		allowImproper: true,
		criteria: ["produtos_cruzados", "um_meio"],
	},
};

function coprimeNumerators(denominator: number, proper: boolean): number[] {
	const min = proper ? 1 : denominator + 1;
	const max = proper ? denominator - 1 : denominator * 2 - 1;
	const result: number[] = [];
	for (let numerator = min; numerator <= max; numerator++) {
		if (gcd(numerator, denominator) === 1) {
			result.push(numerator);
		}
	}
	return result;
}

function chooseCoprimeNumerator(
	rng: Rng,
	denominator: number,
	proper: boolean,
): number | null {
	const candidates = coprimeNumerators(denominator, proper);
	return candidates.length === 0 ? null : rng.pick(candidates);
}

function buildSameDenominator(rng: Rng, profile: Profile): Fraction[] | null {
	const candidates: number[] = [];
	for (
		let denominator = profile.minDenominator;
		denominator <= profile.maxDenominator;
		denominator++
	) {
		if (coprimeNumerators(denominator, true).length >= 4) {
			candidates.push(denominator);
		}
	}
	if (candidates.length === 0) {
		return null;
	}
	const denominator = rng.pick(candidates);
	const numerators = rng
		.shuffle(coprimeNumerators(denominator, true))
		.slice(0, 4);
	if (numerators.length !== 4) {
		return null;
	}
	return numerators.map((numerator) => ({ numerator, denominator }));
}

function buildSameNumerator(rng: Rng, profile: Profile): Fraction[] | null {
	const maxNumerator = Math.min(5, profile.maxDenominator - 1);
	const numerator = rng.int(1, Math.max(1, maxNumerator));
	const denominators: number[] = [];
	for (
		let denominator = numerator + 1;
		denominator <= profile.maxDenominator;
		denominator++
	) {
		if (gcd(numerator, denominator) === 1) {
			denominators.push(denominator);
		}
	}
	if (denominators.length < 4) {
		return null;
	}
	return rng
		.shuffle(denominators)
		.slice(0, 4)
		.map((denominator) => ({ numerator, denominator }));
}

function chooseHalfCandidate(
	rng: Rng,
	profile: Profile,
	side: "abaixo" | "acima",
): Fraction | null {
	const minDenominator = Math.max(profile.minDenominator, 8);
	for (let attempt = 0; attempt < 40; attempt++) {
		const denominator = rng.int(minDenominator, profile.maxDenominator);
		if (side === "abaixo") {
			const numerator = Math.floor((denominator - 1) / 2);
			if (numerator >= 1 && gcd(numerator, denominator) === 1) {
				return { numerator, denominator };
			}
			continue;
		}
		const numerator = Math.floor(denominator / 2) + 1;
		if (numerator < denominator && gcd(numerator, denominator) === 1) {
			return { numerator, denominator };
		}
	}
	return null;
}

function buildBenchmarkFractions(
	rng: Rng,
	profile: Profile,
): Fraction[] | null {
	const below = chooseHalfCandidate(rng, profile, "abaixo");
	const above = chooseHalfCandidate(rng, profile, "acima");
	if (below === null || above === null) {
		return null;
	}
	const fractions = [below, above];
	const seen = new Set(fractions.map(formatFraction));
	for (let attempt = 0; fractions.length < 4 && attempt < 40; attempt++) {
		const side = rng.chance(0.5) ? "abaixo" : "acima";
		const candidate = chooseHalfCandidate(rng, profile, side);
		if (candidate === null) {
			continue;
		}
		const key = formatFraction(candidate);
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		fractions.push(candidate);
	}
	return fractions.length === 4 ? fractions : null;
}

function buildRandomFractions(rng: Rng, profile: Profile): Fraction[] | null {
	const fractions: Fraction[] = [];
	for (let index = 0; index < 4; index++) {
		const denominator = rng.int(profile.minDenominator, profile.maxDenominator);
		const proper = !profile.allowImproper || rng.chance(0.7);
		const numerator = chooseCoprimeNumerator(rng, denominator, proper);
		if (numerator === null || 2 * numerator === denominator) {
			return null;
		}
		fractions.push({ numerator, denominator });
	}

	const canonical = fractions.map(simplifyFraction);
	const unique = new Map(
		canonical.map((fraction) => [formatFraction(fraction), fraction]),
	);
	const values = [...unique.values()];
	if (values.length !== 4) {
		return null;
	}
	const denominators = new Set(values.map((fraction) => fraction.denominator));
	const numerators = new Set(values.map((fraction) => fraction.numerator));
	if (denominators.size < 2 || numerators.size < 2) {
		return null;
	}
	return values;
}

function buildFractions(
	rng: Rng,
	profile: Profile,
	criterion: Criterion,
): Fraction[] | null {
	if (criterion === "mesmo_denominador") {
		return buildSameDenominator(rng, profile);
	}
	if (criterion === "mesmo_numerador") {
		return buildSameNumerator(rng, profile);
	}
	if (criterion === "um_meio") {
		return buildBenchmarkFractions(rng, profile);
	}
	return buildRandomFractions(rng, profile);
}

function dimensionsFor(
	level: Level,
	criterion: Criterion,
	fractions: readonly Fraction[],
): DifficultyDimensions {
	const improper = fractions.some(
		(fraction) => fraction.numerator > fraction.denominator,
	);
	const structureByCriterion: Record<Criterion, number> = {
		mesmo_denominador: 1,
		mesmo_numerador: 2,
		produtos_cruzados: 3,
		um_meio: 4,
	};
	const stepsByCriterion: Record<Criterion, number> = {
		mesmo_denominador: 1,
		mesmo_numerador: 1,
		produtos_cruzados: 2,
		um_meio: 3,
	};
	const flexibilityByCriterion: Record<Criterion, number> = {
		mesmo_denominador: 1,
		mesmo_numerador: 2,
		produtos_cruzados: 3,
		um_meio: 4,
	};
	const dependenciesByCriterion: Record<Criterion, number> = {
		mesmo_denominador: 1,
		mesmo_numerador: 1,
		produtos_cruzados: 2,
		um_meio: 2,
	};
	const maxValue = Math.max(
		...fractions.flatMap((fraction) => [
			fraction.numerator,
			fraction.denominator,
		]),
	);
	return {
		magnitude: magnitudeScore(maxValue),
		estrutura: clampDimension(
			structureByCriterion[criterion] + (improper ? 1 : 0),
		),
		etapas: clampDimension(stepsByCriterion[criterion] + (improper ? 1 : 0)),
		reagrupamento: clampDimension(
			criterion === "produtos_cruzados" || criterion === "um_meio" ? 2 : 1,
		),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(flexibilityByCriterion[criterion]),
		dependencias: clampDimension(
			dependenciesByCriterion[criterion] + (improper ? 1 : 0),
		),
	};
}

function buildExplanation(
	criterion: Criterion,
	sorted: readonly Fraction[],
	answer: Fraction,
	target: Target,
): string {
	const ordered = sorted.map(formatFraction).join(" < ");
	const conclusion = `Assim, ${formatFraction(answer)} é a ${target} fração.`;
	if (criterion === "mesmo_denominador") {
		const denominator = sorted[0]?.denominator ?? answer.denominator;
		const numerators = sorted
			.map((fraction) => formatNumber(fraction.numerator))
			.join(" < ");
		return `Como os denominadores são iguais a ${formatNumber(denominator)}, basta comparar os numeradores: ${numerators}. ${conclusion}`;
	}
	if (criterion === "mesmo_numerador") {
		const numerator = sorted[0]?.numerator ?? answer.numerator;
		return `Como os numeradores são iguais a ${formatNumber(numerator)}, quanto maior o denominador, menor a fração. Na ordem crescente: ${ordered}. ${conclusion}`;
	}
	if (criterion === "um_meio") {
		const below = sorted
			.filter(
				(fraction) =>
					compareFractions(fraction, { numerator: 1, denominator: 2 }) < 0,
			)
			.map(formatFraction)
			.join(", ");
		const above = sorted
			.filter(
				(fraction) =>
					compareFractions(fraction, { numerator: 1, denominator: 2 }) > 0,
			)
			.map(formatFraction)
			.join(", ");
		return `Compare com 1/2: ${below} ficam abaixo de 1/2 e ${above} ficam acima. Na ordem crescente: ${ordered}. ${conclusion}`;
	}
	return `Compare as frações por produtos cruzados. Na ordem crescente: ${ordered}. ${conclusion}`;
}

function buildFractionComparison(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const criterion = rng.pick(profile.criteria);
	const fractions = buildFractions(rng, profile, criterion);
	if (fractions === null) {
		return null;
	}

	const sorted = [...fractions].sort(compareFractions);
	const target: Target = rng.chance(0.5) ? "maior" : "menor";
	const chosen = target === "maior" ? sorted[sorted.length - 1] : sorted[0];
	if (chosen === undefined) {
		return null;
	}
	const displayed = rng.shuffle(fractions);
	const distractors = displayed
		.filter((fraction) => !fractionsEqual(fraction, chosen))
		.map(formatFraction);
	if (distractors.length !== 3) {
		return null;
	}

	return makeExercise({
		generatorId: "GER-FRA-003",
		skillId: "rel.fracoes",
		level,
		parameters: {
			alvo: target,
			criterio: criterion,
			fracoes: displayed.map((fraction) => ({
				numerador: fraction.numerator,
				denominador: fraction.denominator,
			})),
			resposta: formatFraction(chosen),
			max_denominador: profile.maxDenominator,
			max_numerador: profile.allowImproper
				? profile.maxDenominator * 2
				: profile.maxDenominator - 1,
			permite_impropria: profile.allowImproper,
			forma_esperada: "equivalente",
		},
		dimensions: dimensionsFor(level, criterion, fractions),
		statement: `Qual é a ${target} fração: ${displayed.map(formatFraction).join(", ")}?`,
		answerType: "fraction",
		expectedAnswer: formatFraction(chosen),
		acceptedAnswers: [],
		distractors,
		explanation: buildExplanation(criterion, sorted, chosen, target),
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `fracao-comparacao:${criterion}:${target}:${[...fractions].sort(compareFractions).map(formatFraction).join(",")}`,
	});
}

export const fractionComparisonGenerator: Generator = {
	id: "GER-FRA-003",
	skillId: "rel.fracoes",
	name: "Comparação de frações",
	generate(level, options) {
		return runGeneration(
			"GER-FRA-003",
			level,
			options,
			buildFractionComparison,
		);
	},
};
