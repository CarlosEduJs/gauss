import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);

export const groupRoleEnum = pgEnum("group_role", ["owner", "admin", "member"]);

export const groupVisibilityEnum = pgEnum("group_visibility", [
	"private",
	"public",
]);

export const gameModeEnum = pgEnum("game_mode", [
	"placement",
	"trilha",
	"treino",
	"desafio_do_dia",
	"duelo",
	"sala",
]);

export const gameStatusEnum = pgEnum("game_status", [
	"active",
	"finished",
	"abandoned",
]);

export const challengeTypeEnum = pgEnum("challenge_type", [
	"conta_direta",
	"estimativa",
	"conta_reversa",
	"verdadeiro_ou_falso",
	"quebra_cabeca",
	"mercadinho",
	"sequencia",
]);

export const answerTypeEnum = pgEnum("answer_type", [
	"integer",
	"decimal",
	"expression",
	"term_set",
	"fraction",
	"percentage",
	"ratio",
	"representation",
	"comparison_symbol",
	"boolean",
]);

export const levelEnum = pgEnum("level", [
	"inicial",
	"basico",
	"intermediario",
	"avancado",
	"superior",
]);

export const leagueEnum = pgEnum("league", ["bronze", "prata", "ouro"]);

export const patentEnum = pgEnum("patent", [
	"observador",
	"aprendiz_numerico",
	"calculista",
	"estrategista",
	"analista",
	"investigador",
	"mestre_do_padrao",
	"pensador_quantitativo",
	"sabio_de_gauss",
]);

export const trackStepKindEnum = pgEnum("track_step_kind", [
	"explicacao",
	"pratica",
	"desafio",
]);

export const duelStatusEnum = pgEnum("duel_status", [
	"pending",
	"active",
	"finished",
	"cancelled",
]);
