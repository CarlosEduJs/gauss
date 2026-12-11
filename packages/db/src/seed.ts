import { eq } from "drizzle-orm";

import { createDbClient, type Database, withDbContext } from "./index";
import {
	achievement,
	cosmeticItem,
	generatorStat,
	track,
	trackStep,
} from "./schema";
import {
	ACHIEVEMENT_SEEDS,
	buildGeneratorStatSeeds,
	buildTrackSeeds,
	loadCosmeticItemSeeds,
} from "./seed-data";

export interface SeedSummary {
	tracks: number;
	trackSteps: number;
	cosmeticItems: number;
	achievements: number;
	generatorStats: number;
}

export async function seedGaussCatalog(db: Database): Promise<SeedSummary> {
	const { tracks, steps } = buildTrackSeeds();
	const cosmeticItems = loadCosmeticItemSeeds();
	const statRows = buildGeneratorStatSeeds();

	return withDbContext(db, { role: "admin" }, async (tx) => {
		const trackIdBySlug = new Map<string, string>();

		for (const item of tracks) {
			const [upserted] = await tx
				.insert(track)
				.values({
					skillId: item.skillId,
					slug: item.slug,
					title: item.title,
					description: item.description,
					orderIndex: item.orderIndex,
					published: item.published,
				})
				.onConflictDoUpdate({
					target: track.slug,
					set: {
						skillId: item.skillId,
						title: item.title,
						description: item.description,
						orderIndex: item.orderIndex,
						published: item.published,
					},
				})
				.returning({ id: track.id, slug: track.slug });

			if (upserted) {
				trackIdBySlug.set(upserted.slug, upserted.id);
			} else {
				const [existing] = await tx
					.select({ id: track.id })
					.from(track)
					.where(eq(track.slug, item.slug))
					.limit(1);
				if (existing) {
					trackIdBySlug.set(item.slug, existing.id);
				}
			}
		}

		for (const step of steps) {
			const trackId = trackIdBySlug.get(step.trackSlug);
			if (!trackId) {
				continue;
			}
			await tx
				.insert(trackStep)
				.values({
					trackId,
					stepIndex: step.stepIndex,
					kind: step.kind,
					skillId: step.skillId,
					targetLevel: step.targetLevel,
					config: step.config,
				})
				.onConflictDoUpdate({
					target: [trackStep.trackId, trackStep.stepIndex],
					set: {
						kind: step.kind,
						skillId: step.skillId,
						targetLevel: step.targetLevel,
						config: step.config,
					},
				});
		}

		for (const item of cosmeticItems) {
			await tx
				.insert(cosmeticItem)
				.values({
					code: item.code,
					kind: item.kind,
					name: item.name,
					description: item.description,
					svg: item.svg,
					rarity: item.rarity,
					priceSparks: item.priceSparks,
					unlockCriteria: item.unlockCriteria,
					metadata: item.metadata,
					enabled: item.enabled,
				})
				.onConflictDoUpdate({
					target: cosmeticItem.code,
					set: {
						kind: item.kind,
						name: item.name,
						description: item.description,
						svg: item.svg,
						rarity: item.rarity,
						priceSparks: item.priceSparks,
						unlockCriteria: item.unlockCriteria,
						metadata: item.metadata,
						enabled: item.enabled,
					},
				});
		}

		for (const item of ACHIEVEMENT_SEEDS) {
			await tx
				.insert(achievement)
				.values({
					code: item.code,
					name: item.name,
					description: item.description,
					category: item.category,
					tier: item.tier,
					iconCode: item.iconCode,
					rarity: item.rarity,
					hidden: item.hidden,
					criteria: item.criteria,
					points: item.points,
				})
				.onConflictDoUpdate({
					target: achievement.code,
					set: {
						name: item.name,
						description: item.description,
						category: item.category,
						tier: item.tier,
						iconCode: item.iconCode,
						rarity: item.rarity,
						hidden: item.hidden,
						criteria: item.criteria,
						points: item.points,
					},
				});
		}

		for (const stat of statRows) {
			await tx
				.insert(generatorStat)
				.values(stat)
				.onConflictDoNothing({
					target: [generatorStat.generatorId, generatorStat.level],
				});
		}

		return {
			tracks: tracks.length,
			trackSteps: steps.length,
			cosmeticItems: cosmeticItems.length,
			achievements: ACHIEVEMENT_SEEDS.length,
			generatorStats: statRows.length,
		};
	});
}

if (import.meta.main) {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error("DATABASE_URL não definida para executar o seed.");
	}
	const client = createDbClient({ DATABASE_URL: databaseUrl });
	try {
		const summary = await seedGaussCatalog(client.db);
		console.log("Seed do Gauss concluído:", summary);
	} finally {
		await client.close();
	}
}
