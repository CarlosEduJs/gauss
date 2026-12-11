import "server-only";

export type AppErrorCode =
	| "unauthorized"
	| "forbidden"
	| "not_found"
	| "conflict"
	| "validation_error"
	| "internal_error";

export class AppError extends Error {
	readonly code: AppErrorCode;
	readonly status: number;

	constructor(code: AppErrorCode, message: string, status: number) {
		super(message);
		this.name = "AppError";
		this.code = code;
		this.status = status;
	}
}

export class UnauthorizedError extends AppError {
	constructor(message = "Sessão não encontrada.") {
		super("unauthorized", message, 401);
		this.name = "UnauthorizedError";
	}
}

export class ForbiddenError extends AppError {
	constructor(message = "Acesso negado.") {
		super("forbidden", message, 403);
		this.name = "ForbiddenError";
	}
}

export class NotFoundError extends AppError {
	constructor(message = "Recurso não encontrado.") {
		super("not_found", message, 404);
		this.name = "NotFoundError";
	}
}

export class ConflictError extends AppError {
	constructor(message = "Operação em conflito com o estado atual.") {
		super("conflict", message, 409);
		this.name = "ConflictError";
	}
}

export class ValidationError extends AppError {
	constructor(message = "Dados inválidos.") {
		super("validation_error", message, 422);
		this.name = "ValidationError";
	}
}

export function httpStatusForError(error: unknown): number {
	if (error instanceof AppError) {
		return error.status;
	}
	return 500;
}

export function toActionError(error: unknown) {
	if (error instanceof AppError) {
		return {
			code: error.code,
			message: error.message,
		};
	}

	return {
		code: "internal_error" as const,
		message: "Erro interno inesperado.",
	};
}
