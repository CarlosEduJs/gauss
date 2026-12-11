import type { GeneratorId } from "./ids";
import type { Level } from "./levels";

export class GenerationError extends Error {
	readonly generatorId: GeneratorId;
	readonly level: Level;
	readonly attempts: number;

	constructor(generatorId: GeneratorId, level: Level, attempts: number) {
		super(
			`Não foi possível gerar um exercício válido para ${generatorId} no nível ${level} após ${attempts} tentativas`,
		);
		this.name = "GenerationError";
		this.generatorId = generatorId;
		this.level = level;
		this.attempts = attempts;
	}
}
