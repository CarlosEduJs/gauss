import { makeExercise, runGeneration } from "../engine";
import type { ExerciseInstance, Generator } from "../types";
import { buildSequence } from "./reasoning-sequences";

export const challengeSequenceGenerator: Generator = {
	id: "GER-DES-006",
	skillId: "rac.sequencias-numericas",
	name: "Sequência",
	generate(level, options): ExerciseInstance {
		return runGeneration("GER-DES-006", level, options, (context) => {
			const base = buildSequence(context);
			if (base === null) {
				return null;
			}
			return makeExercise({
				generatorId: "GER-DES-006",
				skillId: "rac.sequencias-numericas",
				challengeType: "sequencia",
				level,
				parameters: base.parameters,
				dimensions: base.difficulty.dimensions,
				statement: base.statement,
				answerType: base.answer_type,
				expectedAnswer: base.expected_answer,
				acceptedAnswers: base.accepted_answers,
				distractors: base.distractors,
				explanation: base.explanation,
				seed: context.seed,
				sequenceIndex: context.sequenceIndex,
				structureKey: `des:seq:${base.metadata.structure_key}`,
			});
		});
	},
};
