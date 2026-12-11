import { and, asc, count, desc, eq, gt, lt, or } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import { track, trackStep, userTrackProgress } from "../schema";
import {
	type CursorPageInput,
	type CursorPageOutput,
	clampCursorLimit,
	clampRankingPagination,
	decodeTimeCursor,
	encodeTimeCursor,
	type OffsetPageInput,
	resolveUserContext,
} from "./shared";

export interface TrackSummaryDTO {
	id: string;
	skillId: string | null;
	slug: string;
	title: string;
	description: string | null;
	orderIndex: number;
	stepCount: number;
}

export interface TrackStepDTO {
	id: string;
	trackId: string;
	stepIndex: number;
	kind: "explicacao" | "pratica" | "desafio";
	skillId: string | null;
	targetLevel: "inicial" | "basico" | "intermediario" | "avancado" | "superior";
	config: Record<string, unknown>;
}

export interface TrackDetailDTO {
	track: TrackSummaryDTO;
	steps: TrackStepDTO[];
}

export interface TrackWithProgressDTO extends TrackDetailDTO {
	progress: {
		currentStepIndex: number;
		unlockedAt: Date | null;
		completedAt: Date | null;
		updatedAt: Date | null;
	};
}

export interface UserTrackProgressDTO {
	trackId: string;
	slug: string;
	title: string;
	skillId: string | null;
	currentStepIndex: number;
	unlockedAt: Date | null;
	completedAt: Date | null;
	updatedAt: Date;
}

export async function listPublishedTracks(
	db: Database,
	ctx: DbContext,
	input: OffsetPageInput = {},
): Promise<TrackSummaryDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const { limit, offset } = clampRankingPagination(input);

	return withDbContext(db, safeCtx, async (tx) => {
		const rows = await tx
			.select({
				id: track.id,
				skillId: track.skillId,
				slug: track.slug,
				title: track.title,
				description: track.description,
				orderIndex: track.orderIndex,
				stepCount: count(trackStep.id),
			})
			.from(track)
			.leftJoin(trackStep, eq(trackStep.trackId, track.id))
			.where(eq(track.published, true))
			.groupBy(track.id)
			.orderBy(asc(track.orderIndex))
			.limit(limit)
			.offset(offset);

		return rows.map((row) => ({
			...row,
			stepCount: Number(row.stepCount),
		}));
	});
}

export async function getTrackBySlug(
	db: Database,
	ctx: DbContext,
	input: { slug: string },
): Promise<TrackDetailDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [trackRow] = await tx
			.select()
			.from(track)
			.where(eq(track.slug, input.slug))
			.limit(1);

		if (!trackRow) {
			return null;
		}

		const steps = await tx
			.select()
			.from(trackStep)
			.where(eq(trackStep.trackId, trackRow.id))
			.orderBy(asc(trackStep.stepIndex));

		return {
			track: {
				id: trackRow.id,
				skillId: trackRow.skillId,
				slug: trackRow.slug,
				title: trackRow.title,
				description: trackRow.description,
				orderIndex: trackRow.orderIndex,
				stepCount: steps.length,
			},
			steps: steps.map((step) => ({
				id: step.id,
				trackId: step.trackId,
				stepIndex: step.stepIndex,
				kind: step.kind,
				skillId: step.skillId,
				targetLevel: step.targetLevel,
				config: step.config,
			})),
		};
	});
}

export async function getTrackWithProgress(
	db: Database,
	ctx: DbContext,
	input: { slug: string },
): Promise<TrackWithProgressDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [trackRow] = await tx
			.select()
			.from(track)
			.where(eq(track.slug, input.slug))
			.limit(1);

		if (!trackRow) {
			return null;
		}

		const steps = await tx
			.select()
			.from(trackStep)
			.where(eq(trackStep.trackId, trackRow.id))
			.orderBy(asc(trackStep.stepIndex));

		const [progressRow] = await tx
			.select()
			.from(userTrackProgress)
			.where(
				and(
					eq(userTrackProgress.userId, safeCtx.userId),
					eq(userTrackProgress.trackId, trackRow.id),
				),
			)
			.limit(1);

		return {
			track: {
				id: trackRow.id,
				skillId: trackRow.skillId,
				slug: trackRow.slug,
				title: trackRow.title,
				description: trackRow.description,
				orderIndex: trackRow.orderIndex,
				stepCount: steps.length,
			},
			steps: steps.map((step) => ({
				id: step.id,
				trackId: step.trackId,
				stepIndex: step.stepIndex,
				kind: step.kind,
				skillId: step.skillId,
				targetLevel: step.targetLevel,
				config: step.config,
			})),
			progress: {
				currentStepIndex: progressRow?.currentStepIndex ?? 0,
				unlockedAt: progressRow?.unlockedAt ?? null,
				completedAt: progressRow?.completedAt ?? null,
				updatedAt: progressRow?.updatedAt ?? null,
			},
		};
	});
}

export async function listUserTrackProgress(
	db: Database,
	ctx: DbContext,
	input: CursorPageInput = {},
): Promise<CursorPageOutput<UserTrackProgressDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const whereClause = cursor
			? and(
					eq(userTrackProgress.userId, safeCtx.userId),
					or(
						lt(userTrackProgress.updatedAt, cursor.ts),
						and(
							eq(userTrackProgress.updatedAt, cursor.ts),
							lt(userTrackProgress.trackId, cursor.id),
						),
					),
				)
			: eq(userTrackProgress.userId, safeCtx.userId);

		const rows = await tx
			.select({
				trackId: track.id,
				slug: track.slug,
				title: track.title,
				skillId: track.skillId,
				currentStepIndex: userTrackProgress.currentStepIndex,
				unlockedAt: userTrackProgress.unlockedAt,
				completedAt: userTrackProgress.completedAt,
				updatedAt: userTrackProgress.updatedAt,
			})
			.from(userTrackProgress)
			.innerJoin(track, eq(track.id, userTrackProgress.trackId))
			.where(whereClause)
			.orderBy(
				desc(userTrackProgress.updatedAt),
				desc(userTrackProgress.trackId),
			)
			.limit(limit + 1);

		const hasMore = rows.length > limit;
		const items = hasMore ? rows.slice(0, limit) : rows;
		const last = items[items.length - 1];

		return {
			items,
			nextCursor:
				hasMore && last ? encodeTimeCursor(last.updatedAt, last.trackId) : null,
		};
	});
}

export async function getNextTrackStep(
	db: Database,
	ctx: DbContext,
	input: { trackId: string },
): Promise<TrackStepDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [progressRow] = await tx
			.select({ currentStepIndex: userTrackProgress.currentStepIndex })
			.from(userTrackProgress)
			.where(
				and(
					eq(userTrackProgress.userId, safeCtx.userId),
					eq(userTrackProgress.trackId, input.trackId),
				),
			)
			.limit(1);

		const currentIdx = progressRow?.currentStepIndex ?? -1;

		const [nextStep] = await tx
			.select()
			.from(trackStep)
			.where(
				and(
					eq(trackStep.trackId, input.trackId),
					progressRow
						? gt(trackStep.stepIndex, currentIdx)
						: eq(trackStep.stepIndex, 0),
				),
			)
			.orderBy(asc(trackStep.stepIndex))
			.limit(1);

		if (!nextStep) {
			return null;
		}

		return {
			id: nextStep.id,
			trackId: nextStep.trackId,
			stepIndex: nextStep.stepIndex,
			kind: nextStep.kind,
			skillId: nextStep.skillId,
			targetLevel: nextStep.targetLevel,
			config: nextStep.config,
		};
	});
}

export async function getTrackByIdTx(
	tx: Transaction,
	input: { trackId: string },
): Promise<TrackSummaryDTO | null> {
	const [trackRow] = await tx
		.select()
		.from(track)
		.where(eq(track.id, input.trackId))
		.limit(1);

	if (!trackRow) {
		return null;
	}

	const [stepCountRow] = await tx
		.select({ value: count(trackStep.id) })
		.from(trackStep)
		.where(eq(trackStep.trackId, trackRow.id));

	return {
		id: trackRow.id,
		skillId: trackRow.skillId,
		slug: trackRow.slug,
		title: trackRow.title,
		description: trackRow.description,
		orderIndex: trackRow.orderIndex,
		stepCount: Number(stepCountRow?.value ?? 0),
	};
}

export async function getTrackStepByIdTx(
	tx: Transaction,
	input: { stepId: string },
): Promise<TrackStepDTO | null> {
	const [step] = await tx
		.select()
		.from(trackStep)
		.where(eq(trackStep.id, input.stepId))
		.limit(1);

	if (!step) {
		return null;
	}

	return {
		id: step.id,
		trackId: step.trackId,
		stepIndex: step.stepIndex,
		kind: step.kind,
		skillId: step.skillId,
		targetLevel: step.targetLevel,
		config: step.config,
	};
}

export async function getTrackStepByIndexTx(
	tx: Transaction,
	input: { trackId: string; stepIndex: number },
): Promise<TrackStepDTO | null> {
	const [step] = await tx
		.select()
		.from(trackStep)
		.where(
			and(
				eq(trackStep.trackId, input.trackId),
				eq(trackStep.stepIndex, input.stepIndex),
			),
		)
		.limit(1);

	if (!step) {
		return null;
	}

	return {
		id: step.id,
		trackId: step.trackId,
		stepIndex: step.stepIndex,
		kind: step.kind,
		skillId: step.skillId,
		targetLevel: step.targetLevel,
		config: step.config,
	};
}

export async function getUserTrackProgressTx(
	tx: Transaction,
	ctx: DbContext,
	input: { trackId: string },
): Promise<{
	currentStepIndex: number;
	unlockedAt: Date | null;
	completedAt: Date | null;
	updatedAt: Date;
} | null> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({
			currentStepIndex: userTrackProgress.currentStepIndex,
			unlockedAt: userTrackProgress.unlockedAt,
			completedAt: userTrackProgress.completedAt,
			updatedAt: userTrackProgress.updatedAt,
		})
		.from(userTrackProgress)
		.where(
			and(
				eq(userTrackProgress.userId, safeCtx.userId),
				eq(userTrackProgress.trackId, input.trackId),
			),
		)
		.limit(1);

	return row ?? null;
}

export async function upsertUserTrackProgressTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		trackId: string;
		currentStepIndex: number;
		unlockedAt?: Date | null;
		completedAt?: Date | null;
	},
): Promise<void> {
	const safeCtx = resolveUserContext(ctx);
	const now = new Date();
	const [existing] = await tx
		.select({ id: userTrackProgress.trackId })
		.from(userTrackProgress)
		.where(
			and(
				eq(userTrackProgress.userId, safeCtx.userId),
				eq(userTrackProgress.trackId, input.trackId),
			),
		)
		.limit(1);

	if (existing) {
		await tx
			.update(userTrackProgress)
			.set({
				currentStepIndex: input.currentStepIndex,
				unlockedAt: input.unlockedAt ?? undefined,
				completedAt: input.completedAt ?? undefined,
				updatedAt: now,
			})
			.where(
				and(
					eq(userTrackProgress.userId, safeCtx.userId),
					eq(userTrackProgress.trackId, input.trackId),
				),
			);
		return;
	}

	await tx.insert(userTrackProgress).values({
		userId: safeCtx.userId,
		trackId: input.trackId,
		currentStepIndex: input.currentStepIndex,
		unlockedAt: input.unlockedAt ?? now,
		completedAt: input.completedAt ?? null,
		updatedAt: now,
	});
}
