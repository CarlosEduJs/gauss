import { additionGenerator } from "./generators/addition";
import { challengeEstimationGenerator } from "./generators/challenge-estimation";
import { challengeMarketGenerator } from "./generators/challenge-market";
import { challengePuzzleGenerator } from "./generators/challenge-puzzle";
import { challengeReverseGenerator } from "./generators/challenge-reverse";
import { challengeSequenceGenerator } from "./generators/challenge-sequence";
import { challengeTrueFalseGenerator } from "./generators/challenge-true-false";
import { combinedGenerator } from "./generators/combined";
import { compensationGenerator } from "./generators/compensation";
import { decimalAddSubtractGenerator } from "./generators/decimal-add-subtract";
import { decimalComparisonGenerator } from "./generators/decimal-comparison";
import { decimalConversionGenerator } from "./generators/decimal-conversion";
import { decimalPlaceValueGenerator } from "./generators/decimal-place-value";
import { decimalPowersOfTenGenerator } from "./generators/decimal-powers-of-ten";
import { decompositionGenerator } from "./generators/decomposition";
import { divisionGenerator } from "./generators/division";
import { fractionComparisonGenerator } from "./generators/fraction-comparison";
import { fractionEquivalenceGenerator } from "./generators/fraction-equivalence";
import { fractionOfQuantityGenerator } from "./generators/fraction-of-quantity";
import { magnitudeEquivalenceGenerator } from "./generators/magnitude-equivalence";
import { magnitudeMixedComparisonGenerator } from "./generators/magnitude-mixed-comparison";
import { magnitudeOrderRelationGenerator } from "./generators/magnitude-order-relation";
import { multiplicationGenerator } from "./generators/multiplication";
import { percentageComparisonGenerator } from "./generators/percentage-comparison";
import { percentageConversionGenerator } from "./generators/percentage-conversion";
import { percentageOfQuantityGenerator } from "./generators/percentage-of-quantity";
import { percentagePartWholeGenerator } from "./generators/percentage-part-whole";
import { proportionEquivalenceGenerator } from "./generators/proportion-equivalence";
import { proportionUnknownTermGenerator } from "./generators/proportion-unknown-term";
import { quantitativeEstimationGenerator } from "./generators/quantitative-estimation";
import { quantitativePercentChangeGenerator } from "./generators/quantitative-percent-change";
import { quantitativeScalesGenerator } from "./generators/quantitative-scales";
import { quantitativeUnitPriceGenerator } from "./generators/quantitative-unit-price";
import { quantitativeValueComparisonGenerator } from "./generators/quantitative-value-comparison";
import { ratioProportionalPartsGenerator } from "./generators/ratio-proportional-parts";
import { ratioSimplificationGenerator } from "./generators/ratio-simplification";
import { reasoningEqualitiesGenerator } from "./generators/reasoning-equalities";
import { reasoningOperationRelationsGenerator } from "./generators/reasoning-operation-relations";
import { reasoningRegularitiesGenerator } from "./generators/reasoning-regularities";
import { reasoningSequencesGenerator } from "./generators/reasoning-sequences";
import { reasoningUnknownTermsGenerator } from "./generators/reasoning-unknown-terms";
import { statisticsEstimationGenerator } from "./generators/statistics-estimation";
import { statisticsFrequencyGenerator } from "./generators/statistics-frequency";
import { statisticsMeanGenerator } from "./generators/statistics-mean";
import { statisticsProbComparisonGenerator } from "./generators/statistics-prob-comparison";
import { statisticsProbabilityGenerator } from "./generators/statistics-probability";
import { subtractionGenerator } from "./generators/subtraction";
import type { GeneratorId } from "./ids";
import type { Level } from "./levels";
import type { ExerciseInstance, GenerateOptions, Generator } from "./types";

export const GENERATORS: readonly Generator[] = [
	additionGenerator,
	subtractionGenerator,
	multiplicationGenerator,
	divisionGenerator,
	decompositionGenerator,
	compensationGenerator,
	combinedGenerator,
	fractionOfQuantityGenerator,
	fractionEquivalenceGenerator,
	fractionComparisonGenerator,
	decimalPlaceValueGenerator,
	decimalComparisonGenerator,
	decimalAddSubtractGenerator,
	decimalPowersOfTenGenerator,
	decimalConversionGenerator,
	percentageConversionGenerator,
	percentageOfQuantityGenerator,
	percentagePartWholeGenerator,
	percentageComparisonGenerator,
	ratioSimplificationGenerator,
	ratioProportionalPartsGenerator,
	proportionUnknownTermGenerator,
	proportionEquivalenceGenerator,
	magnitudeMixedComparisonGenerator,
	magnitudeOrderRelationGenerator,
	magnitudeEquivalenceGenerator,
	reasoningSequencesGenerator,
	reasoningRegularitiesGenerator,
	reasoningUnknownTermsGenerator,
	reasoningEqualitiesGenerator,
	reasoningOperationRelationsGenerator,
	statisticsProbabilityGenerator,
	statisticsFrequencyGenerator,
	statisticsMeanGenerator,
	statisticsProbComparisonGenerator,
	statisticsEstimationGenerator,
	quantitativeValueComparisonGenerator,
	quantitativeUnitPriceGenerator,
	quantitativePercentChangeGenerator,
	quantitativeScalesGenerator,
	quantitativeEstimationGenerator,
	challengeTrueFalseGenerator,
	challengeEstimationGenerator,
	challengeReverseGenerator,
	challengePuzzleGenerator,
	challengeMarketGenerator,
	challengeSequenceGenerator,
];

export const GENERATOR_REGISTRY: Record<GeneratorId, Generator> = {
	"GER-ARI-001": additionGenerator,
	"GER-ARI-002": subtractionGenerator,
	"GER-ARI-003": multiplicationGenerator,
	"GER-ARI-004": divisionGenerator,
	"GER-ARI-005": decompositionGenerator,
	"GER-ARI-006": compensationGenerator,
	"GER-ARI-007": combinedGenerator,
	"GER-FRA-001": fractionOfQuantityGenerator,
	"GER-FRA-002": fractionEquivalenceGenerator,
	"GER-FRA-003": fractionComparisonGenerator,
	"GER-DEC-001": decimalPlaceValueGenerator,
	"GER-DEC-002": decimalComparisonGenerator,
	"GER-DEC-003": decimalAddSubtractGenerator,
	"GER-DEC-004": decimalPowersOfTenGenerator,
	"GER-DEC-005": decimalConversionGenerator,
	"GER-POR-001": percentageConversionGenerator,
	"GER-POR-002": percentageOfQuantityGenerator,
	"GER-POR-003": percentagePartWholeGenerator,
	"GER-POR-004": percentageComparisonGenerator,
	"GER-RAZ-001": ratioSimplificationGenerator,
	"GER-RAZ-002": ratioProportionalPartsGenerator,
	"GER-PRO-001": proportionUnknownTermGenerator,
	"GER-PRO-002": proportionEquivalenceGenerator,
	"GER-CMP-001": magnitudeMixedComparisonGenerator,
	"GER-CMP-002": magnitudeOrderRelationGenerator,
	"GER-CMP-003": magnitudeEquivalenceGenerator,
	"GER-RAC-001": reasoningSequencesGenerator,
	"GER-RAC-002": reasoningRegularitiesGenerator,
	"GER-RAC-003": reasoningUnknownTermsGenerator,
	"GER-RAC-004": reasoningEqualitiesGenerator,
	"GER-RAC-005": reasoningOperationRelationsGenerator,
	"GER-EST-001": statisticsProbabilityGenerator,
	"GER-EST-002": statisticsFrequencyGenerator,
	"GER-EST-003": statisticsMeanGenerator,
	"GER-EST-004": statisticsProbComparisonGenerator,
	"GER-EST-005": statisticsEstimationGenerator,
	"GER-PEN-001": quantitativeValueComparisonGenerator,
	"GER-PEN-002": quantitativeUnitPriceGenerator,
	"GER-PEN-003": quantitativePercentChangeGenerator,
	"GER-PEN-004": quantitativeScalesGenerator,
	"GER-PEN-005": quantitativeEstimationGenerator,
	"GER-DES-001": challengeTrueFalseGenerator,
	"GER-DES-002": challengeEstimationGenerator,
	"GER-DES-003": challengeReverseGenerator,
	"GER-DES-004": challengePuzzleGenerator,
	"GER-DES-005": challengeMarketGenerator,
	"GER-DES-006": challengeSequenceGenerator,
};

export function getGenerator(id: GeneratorId): Generator {
	return GENERATOR_REGISTRY[id];
}

export function generateExercise(
	generatorId: GeneratorId,
	level: Level,
	options: GenerateOptions,
): ExerciseInstance {
	return GENERATOR_REGISTRY[generatorId].generate(level, options);
}
