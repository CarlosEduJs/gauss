import type { GeneratorId } from "./ids";
import { deriveSeed, Rng } from "./rng";
import type { AnswerValue, ExerciseInstance } from "./types";

type PublicParameterRule =
	| readonly string[]
	| ((parameters: Record<string, unknown>) => readonly string[]);

function byTipo(
	rules: Record<string, readonly string[]>,
	fallback: readonly string[] = [],
): (parameters: Record<string, unknown>) => readonly string[] {
	return (parameters) => {
		const tipo = parameters.tipo;
		return typeof tipo === "string" ? (rules[tipo] ?? fallback) : fallback;
	};
}

const PUBLIC_PARAMETER_RULES: Record<GeneratorId, PublicParameterRule> = {
	"GER-ARI-001": [
		"num_parcelas",
		"max_parcela",
		"max_digitos",
		"max_reagrupamentos",
		"max_resultado",
		"proximidade_base",
		"distribuicao",
		"parcelas",
	],
	"GER-ARI-002": [
		"max_minuendo",
		"max_subtraendo",
		"min_diferenca",
		"max_diferenca",
		"max_reagrupamentos",
		"proximidade_base",
		"permite_negativo",
		"minuendo",
		"subtraendo",
	],
	"GER-ARI-003": [
		"num_fatores",
		"max_fator",
		"max_digitos",
		"max_produto",
		"max_etapas",
		"estrutura",
		"fatores",
	],
	"GER-ARI-004": [
		"max_dividendo",
		"max_divisor",
		"min_divisor",
		"max_quociente",
		"exato",
		"max_resto",
		"estrutura",
		"dividendo",
		"divisor",
	],
	"GER-ARI-005": [
		"numero_referencia",
		"tipo",
		"qtd_partes",
		"restricao",
		"aplicacao",
		"aplicacao_operando",
		"multiplas",
	],
	"GER-ARI-006": [
		"operacao",
		"base",
		"distancia_base",
		"tipo_ajuste",
		"qtd_ajustes",
		"max_etapas",
		"valor_original",
		"valor_compensado",
		"valor_near_lado",
		"operando_esquerdo",
		"operando_direito",
	],
	"GER-ARI-007": [
		"num_operacoes",
		"num_operandos",
		"tipos_operacao",
		"prioridade",
		"agrupamento",
		"max_intermediario",
		"max_resultado",
		"permite_negativo",
		"expressao",
	],
	"GER-FRA-001": [
		"numerador",
		"denominador",
		"quantidade",
		"fator_escala",
		"parte",
		"tipo_fracao",
		"simplificavel",
		"max_denominador",
		"max_quantidade",
		"max_resultado",
	],
	"GER-FRA-002": byTipo({
		simplificar: [
			"tipo",
			"numerador_origem",
			"denominador_origem",
			"forma_esperada",
			"max_denominador",
			"max_fator_comum",
			"tipo_fracao",
		],
		completar: [
			"tipo",
			"numerador_origem",
			"denominador_origem",
			"lacuna",
			"valor_conhecido",
			"max_valor_alvo",
			"max_denominador",
			"tipo_fracao",
		],
	}),
	"GER-FRA-003": [
		"alvo",
		"criterio",
		"fracoes",
		"max_denominador",
		"max_numerador",
		"permite_impropria",
		"forma_esperada",
	],
	"GER-DEC-001": byTipo({
		valor_posicional: [
			"tipo",
			"numero",
			"parte_inteira",
			"digitos_decimais",
			"casas_decimais",
			"digito",
			"posicao",
			"ordem",
			"max_inteiros",
			"max_casas_decimais",
		],
		decompor: [
			"tipo",
			"numero",
			"parte_inteira",
			"digitos_decimais",
			"casas_decimais",
			"max_inteiros",
			"max_casas_decimais",
		],
		compor: [
			"tipo",
			"parte_inteira",
			"digitos_decimais",
			"casas_decimais",
			"termos",
			"max_inteiros",
			"max_casas_decimais",
		],
	}),
	"GER-DEC-002": [
		"alvo",
		"criterio",
		"decimais",
		"max_inteiros",
		"min_casas_decimais",
		"max_casas_decimais",
	],
	"GER-DEC-003": byTipo({
		adicao: [
			"tipo",
			"parcelas",
			"casas_decimais",
			"max_inteiros",
			"max_casas_decimais",
			"max_resultado",
			"max_parcelas",
			"max_reagrupamentos",
			"reagrupamentos",
		],
		subtracao: [
			"tipo",
			"minuendo",
			"subtraendo",
			"casas_decimais",
			"max_inteiros",
			"max_casas_decimais",
			"max_resultado",
			"max_parcelas",
			"max_reagrupamentos",
			"reagrupamentos",
		],
	}),
	"GER-DEC-004": [
		"tipo",
		"potencia",
		"fator",
		"operando",
		"casas_decimais_operando",
		"deslocamento",
		"max_inteiros",
		"max_casas_decimais",
		"max_resultado",
	],
	"GER-DEC-005": byTipo({
		fracao_para_decimal: [
			"tipo",
			"numerador",
			"denominador",
			"potencia_de_10",
			"numerador_escalonado",
			"max_denominador",
			"max_casas_decimais",
		],
		decimal_para_fracao: [
			"tipo",
			"decimal",
			"casas_decimais",
			"forma_esperada",
			"max_denominador",
			"max_casas_decimais",
		],
	}),
	"GER-POR-001": byTipo({
		porcentagem_para_decimal: [
			"tipo",
			"percentual",
			"casas_percentual",
			"max_denominador",
			"max_casas_decimais",
			"max_casas_percentual",
		],
		decimal_para_porcentagem: [
			"tipo",
			"decimal",
			"casas_decimais",
			"max_denominador",
			"max_casas_decimais",
			"max_casas_percentual",
		],
		fracao_para_porcentagem: [
			"tipo",
			"numerador",
			"denominador",
			"fracao",
			"max_denominador",
			"max_casas_decimais",
			"max_casas_percentual",
		],
		porcentagem_para_fracao: [
			"tipo",
			"percentual",
			"casas_percentual",
			"forma_esperada",
			"max_denominador",
			"max_casas_decimais",
			"max_casas_percentual",
		],
	}),
	"GER-POR-002": [
		"percentual",
		"quantidade",
		"max_quantidade",
		"max_resultado",
		"max_casas_decimais",
		"estrategia",
	],
	"GER-POR-003": byTipo({
		porcentagem: [
			"tipo",
			"parte",
			"todo",
			"casas_decimais",
			"max_todo",
			"max_resultado",
			"max_casas_decimais",
		],
		todo: [
			"tipo",
			"parte",
			"percentual",
			"casas_decimais",
			"max_todo",
			"max_resultado",
			"max_casas_decimais",
		],
	}),
	"GER-POR-004": [
		"alvo",
		"candidatos",
		"max_quantidade",
		"max_valor",
		"max_casas_decimais",
	],
	"GER-RAZ-001": ["tipo", "valor_a", "valor_b", "max_termo"],
	"GER-RAZ-002": ["tipo", "razao_a", "razao_b", "max_total"],
	"GER-PRO-001": ["posicao_incognita", "max_termo"],
	"GER-PRO-002": [
		"referencia_a",
		"referencia_b",
		"candidatos",
		"forma_esperada",
		"max_termo",
	],
	"GER-CMP-001": [
		"alvo",
		"formatos",
		"candidatos",
		"max_denominador",
		"max_casas_decimais",
		"permite_maior_que_um",
	],
	"GER-CMP-002": [
		"esquerda",
		"direita",
		"formato_esquerda",
		"formato_direita",
		"diferenca_maxima",
	],
	"GER-CMP-003": ["referencia", "formato_referencia", "candidatos"],
	"GER-RAC-001": ["max_termo"],
	"GER-RAC-002": ["entradas", "saidas", "entrada_alvo", "max_saida"],
	"GER-RAC-003": ["estrutura", "a", "b", "c", "max_valor"],
	"GER-RAC-004": [
		"tipo_relacao",
		"expressao_esquerda",
		"expressao_direita",
		"max_valor",
	],
	"GER-RAC-005": ["tipo_relacao", "a", "b", "base_resultado", "max_resultado"],
	"GER-EST-001": [
		"contexto",
		"favoraveis",
		"possiveis",
		"forma_esperada",
		"max_possiveis",
	],
	"GER-EST-002": ["tipo", "total", "max_total"],
	"GER-EST-003": byTipo({
		media_direta: ["tipo", "valores", "quantidade", "max_valor"],
		termo_ausente: ["tipo", "quantidade", "media", "max_valor"],
	}),
	"GER-EST-004": ["fav_a", "pos_a", "fav_b", "pos_b", "max_possiveis"],
	"GER-EST-005": ["operacao", "a", "b", "opcoes", "max_operando"],
	"GER-PEN-001": ["tipo"],
	"GER-PEN-002": byTipo({
		preco_unitario: ["tipo", "quantidade", "preco_total"],
		comparacao_pacotes: ["tipo"],
	}),
	"GER-PEN-003": byTipo({
		taxa_variacao: ["tipo", "direcao", "valor_inicial", "valor_final"],
		aumento: ["tipo", "valor_inicial", "percentual"],
		desconto: ["tipo", "valor_inicial", "percentual"],
	}),
	"GER-PEN-004": byTipo({
		medida_real: ["tipo", "escala", "medida_cm", "unidade_real"],
		medida_desenho: ["tipo", "escala", "medida_real", "unidade_real"],
	}),
	"GER-PEN-005": ["tipo", "opcoes"],
	"GER-DES-001": ["expressao", "valor_exibido"],
	"GER-DES-002": ["a", "b", "tolerancia"],
	"GER-DES-003": ["fator", "deslocamento", "alvo"],
	"GER-DES-004": ["numeros", "alvo"],
	"GER-DES-005": byTipo({
		troco: ["cenario", "quantidade", "preco_unitario", "pago"],
		desconto: ["cenario", "preco_original", "desconto_percentual"],
	}),
	"GER-DES-006": ["max_termo"],
};

export interface PublicExerciseView {
	parameters: Record<string, unknown>;
	options: AnswerValue[];
}

function publicParameterKeys(exercise: ExerciseInstance): readonly string[] {
	const rule = PUBLIC_PARAMETER_RULES[exercise.generator_id];
	return typeof rule === "function" ? rule(exercise.parameters) : rule;
}

export function publicParametersFor(
	exercise: ExerciseInstance,
): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const key of publicParameterKeys(exercise)) {
		if (Object.hasOwn(exercise.parameters, key)) {
			result[key] = exercise.parameters[key];
		}
	}
	return result;
}

export function buildPublicOptions(exercise: ExerciseInstance): AnswerValue[] {
	const rng = new Rng(
		deriveSeed(
			exercise.metadata.derived_seed,
			"PUBLIC_OPTIONS",
			exercise.metadata.sequence_index,
		),
	);
	return rng.shuffle([exercise.expected_answer, ...exercise.distractors]);
}

export function buildPublicExerciseView(
	exercise: ExerciseInstance,
): PublicExerciseView {
	return {
		parameters: publicParametersFor(exercise),
		options: buildPublicOptions(exercise),
	};
}
