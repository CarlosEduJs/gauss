import {
	GENERATOR_IDS,
	GENERATOR_SKILL,
	type GeneratorId,
	SKILL_IDS,
	type SkillId,
} from "./ids";
import { LEVELS, type Level } from "./levels";

export type SkillArea =
	| "aritmetica_mental"
	| "relacoes_numericas"
	| "raciocinio_matematico"
	| "probabilidade_e_estatistica"
	| "pensamento_quantitativo";

export interface SkillNode {
	id: SkillId;
	area: SkillArea;
	prerequisites: readonly SkillId[];
	related: readonly SkillId[];
	generators: readonly GeneratorId[];
}

const GENERATORS_BY_SKILL: Record<SkillId, GeneratorId[]> = {
	"ari.adicao": [],
	"ari.subtracao": [],
	"ari.multiplicacao": [],
	"ari.divisao": [],
	"ari.decomposicao": [],
	"ari.compensacao": [],
	"ari.operacoes-combinadas": [],
	"rel.fracoes": [],
	"rel.decimais": [],
	"rel.porcentagens": [],
	"rel.razoes": [],
	"rel.proporcoes": [],
	"rel.comparacao-de-grandezas": [],
	"rac.sequencias-numericas": [],
	"rac.regularidades": [],
	"rac.termos-desconhecidos": [],
	"rac.igualdades-e-desigualdades": [],
	"rac.relacoes-entre-operacoes": [],
	"est.probabilidade-basica": [],
	"est.frequencia": [],
	"est.media": [],
	"est.comparacao-de-probabilidades": [],
	"est.estimativas": [],
	"pen.comparacao-de-valores": [],
	"pen.preco-por-unidade": [],
	"pen.variacao-percentual": [],
	"pen.escalas": [],
	"pen.estimativas-quantitativas": [],
};

for (const generatorId of GENERATOR_IDS) {
	const skillId = GENERATOR_SKILL[generatorId];
	GENERATORS_BY_SKILL[skillId].push(generatorId);
}

const PREREQUISITES: Record<SkillId, readonly SkillId[]> = {
	"ari.adicao": [],
	"ari.subtracao": [],
	"ari.multiplicacao": ["ari.adicao"],
	"ari.divisao": ["ari.multiplicacao"],
	"ari.decomposicao": ["ari.adicao"],
	"ari.compensacao": ["ari.adicao", "ari.subtracao"],
	"ari.operacoes-combinadas": [
		"ari.adicao",
		"ari.subtracao",
		"ari.multiplicacao",
		"ari.divisao",
	],
	"rel.fracoes": ["ari.divisao"],
	"rel.decimais": ["ari.adicao", "ari.subtracao"],
	"rel.porcentagens": ["ari.multiplicacao", "ari.divisao"],
	"rel.razoes": ["ari.multiplicacao", "ari.divisao"],
	"rel.proporcoes": ["rel.razoes"],
	"rel.comparacao-de-grandezas": [],
	"rac.sequencias-numericas": ["ari.adicao", "ari.subtracao"],
	"rac.regularidades": [],
	"rac.termos-desconhecidos": ["ari.adicao", "ari.subtracao"],
	"rac.igualdades-e-desigualdades": [],
	"rac.relacoes-entre-operacoes": [
		"ari.adicao",
		"ari.subtracao",
		"ari.multiplicacao",
		"ari.divisao",
	],
	"est.probabilidade-basica": ["ari.divisao"],
	"est.frequencia": [],
	"est.media": ["ari.adicao", "ari.divisao"],
	"est.comparacao-de-probabilidades": ["est.probabilidade-basica"],
	"est.estimativas": [],
	"pen.comparacao-de-valores": [],
	"pen.preco-por-unidade": ["ari.divisao"],
	"pen.variacao-percentual": ["rel.porcentagens"],
	"pen.escalas": ["ari.multiplicacao", "ari.divisao"],
	"pen.estimativas-quantitativas": [],
};

const RELATED: Record<SkillId, readonly SkillId[]> = {
	"ari.adicao": ["ari.subtracao", "ari.decomposicao", "ari.compensacao"],
	"ari.subtracao": ["ari.adicao", "ari.decomposicao", "ari.compensacao"],
	"ari.multiplicacao": ["ari.divisao", "ari.decomposicao", "rel.fracoes"],
	"ari.divisao": ["ari.multiplicacao", "rel.fracoes", "rel.proporcoes"],
	"ari.decomposicao": [
		"ari.adicao",
		"ari.subtracao",
		"ari.multiplicacao",
		"ari.compensacao",
		"rac.relacoes-entre-operacoes",
	],
	"ari.compensacao": [
		"ari.adicao",
		"ari.subtracao",
		"ari.decomposicao",
		"est.estimativas",
		"pen.estimativas-quantitativas",
	],
	"ari.operacoes-combinadas": [
		"ari.decomposicao",
		"ari.compensacao",
		"rac.relacoes-entre-operacoes",
	],
	"rel.fracoes": [
		"rel.decimais",
		"rel.porcentagens",
		"rel.proporcoes",
		"est.probabilidade-basica",
		"est.comparacao-de-probabilidades",
	],
	"rel.decimais": [
		"rel.fracoes",
		"rel.porcentagens",
		"rel.comparacao-de-grandezas",
		"pen.variacao-percentual",
	],
	"rel.porcentagens": [
		"rel.fracoes",
		"rel.decimais",
		"pen.variacao-percentual",
		"est.comparacao-de-probabilidades",
	],
	"rel.razoes": [
		"rel.proporcoes",
		"rel.comparacao-de-grandezas",
		"pen.preco-por-unidade",
		"pen.escalas",
	],
	"rel.proporcoes": [
		"rel.fracoes",
		"rel.porcentagens",
		"rel.razoes",
		"pen.escalas",
		"rac.igualdades-e-desigualdades",
	],
	"rel.comparacao-de-grandezas": [
		"rel.fracoes",
		"rel.decimais",
		"rel.razoes",
		"pen.comparacao-de-valores",
	],
	"rac.sequencias-numericas": ["rac.regularidades", "rac.termos-desconhecidos"],
	"rac.regularidades": [
		"rac.sequencias-numericas",
		"rac.relacoes-entre-operacoes",
	],
	"rac.termos-desconhecidos": [
		"rac.sequencias-numericas",
		"rac.relacoes-entre-operacoes",
		"rac.igualdades-e-desigualdades",
	],
	"rac.igualdades-e-desigualdades": [
		"rac.termos-desconhecidos",
		"rel.proporcoes",
	],
	"rac.relacoes-entre-operacoes": [
		"ari.decomposicao",
		"ari.compensacao",
		"rac.regularidades",
	],
	"est.probabilidade-basica": [
		"rel.fracoes",
		"est.comparacao-de-probabilidades",
		"est.frequencia",
	],
	"est.frequencia": ["est.media", "est.probabilidade-basica"],
	"est.media": [
		"est.frequencia",
		"est.estimativas",
		"pen.estimativas-quantitativas",
	],
	"est.comparacao-de-probabilidades": ["rel.fracoes", "rel.porcentagens"],
	"est.estimativas": [
		"est.media",
		"est.probabilidade-basica",
		"pen.estimativas-quantitativas",
	],
	"pen.comparacao-de-valores": [
		"rel.fracoes",
		"rel.decimais",
		"rel.razoes",
		"pen.variacao-percentual",
	],
	"pen.preco-por-unidade": ["rel.razoes", "rel.proporcoes"],
	"pen.variacao-percentual": [
		"rel.porcentagens",
		"pen.comparacao-de-valores",
		"rel.decimais",
	],
	"pen.escalas": ["rel.razoes", "rel.proporcoes"],
	"pen.estimativas-quantitativas": [
		"ari.compensacao",
		"est.media",
		"rel.porcentagens",
	],
};

function areaForSkill(skillId: SkillId): SkillArea {
	if (skillId.startsWith("ari.")) return "aritmetica_mental";
	if (skillId.startsWith("rel.")) return "relacoes_numericas";
	if (skillId.startsWith("rac.")) return "raciocinio_matematico";
	if (skillId.startsWith("est.")) return "probabilidade_e_estatistica";
	return "pensamento_quantitativo";
}

export const SKILL_GRAPH: Record<SkillId, SkillNode> = Object.fromEntries(
	SKILL_IDS.map((skillId) => [
		skillId,
		{
			id: skillId,
			area: areaForSkill(skillId),
			prerequisites: PREREQUISITES[skillId],
			related: RELATED[skillId],
			generators: GENERATORS_BY_SKILL[skillId],
		},
	]),
) as unknown as Record<SkillId, SkillNode>;

export const SKILLS_BY_AREA: Record<SkillArea, readonly SkillId[]> = {
	aritmetica_mental: SKILL_IDS.filter((id) => id.startsWith("ari.")),
	relacoes_numericas: SKILL_IDS.filter((id) => id.startsWith("rel.")),
	raciocinio_matematico: SKILL_IDS.filter((id) => id.startsWith("rac.")),
	probabilidade_e_estatistica: SKILL_IDS.filter((id) => id.startsWith("est.")),
	pensamento_quantitativo: SKILL_IDS.filter((id) => id.startsWith("pen.")),
};

export interface SkillMasteryView {
	mastery: number;
}

export function isSkillFullyUnlocked(
	skills: Record<SkillId, SkillMasteryView>,
	skillId: SkillId,
): boolean {
	const prerequisites = SKILL_GRAPH[skillId].prerequisites;
	return prerequisites.every((prereq) => skills[prereq].mastery >= 0.55);
}

export function maxAllowedLevelForSkill(
	skills: Record<SkillId, SkillMasteryView>,
	skillId: SkillId,
): Level {
	const prerequisites = SKILL_GRAPH[skillId].prerequisites;
	if (prerequisites.length === 0) {
		return "superior";
	}
	const minMastery = Math.min(
		...prerequisites.map((prereq) => skills[prereq].mastery),
	);
	if (minMastery >= 0.55) {
		return "superior";
	}
	const avgMastery =
		prerequisites.reduce((sum, prereq) => sum + skills[prereq].mastery, 0) /
		prerequisites.length;
	if (avgMastery >= 0.35) {
		return "basico";
	}
	return "inicial";
}

export function allowedLevelsForSkill(
	skills: Record<SkillId, SkillMasteryView>,
	skillId: SkillId,
): readonly Level[] {
	const maxLevel = maxAllowedLevelForSkill(skills, skillId);
	const maxIndex = LEVELS.indexOf(maxLevel);
	return LEVELS.slice(0, maxIndex + 1);
}
