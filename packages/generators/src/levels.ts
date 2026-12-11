export const LEVELS = [
	"inicial",
	"basico",
	"intermediario",
	"avancado",
	"superior",
] as const;

export type Level = (typeof LEVELS)[number];

export const LEVEL_INDEX: Record<Level, 1 | 2 | 3 | 4 | 5> = {
	inicial: 1,
	basico: 2,
	intermediario: 3,
	avancado: 4,
	superior: 5,
};

export function isLevel(value: unknown): value is Level {
	return typeof value === "string" && LEVELS.includes(value as Level);
}
