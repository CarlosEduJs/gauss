import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
	user: {
		sessions: r.many.session({
			from: r.user.id,
			to: r.session.userId,
		}),
		accounts: r.many.account({
			from: r.user.id,
			to: r.account.userId,
		}),
		passkeys: r.many.passkey({
			from: r.user.id,
			to: r.passkey.userId,
		}),
		twoFactors: r.many.twoFactor({
			from: r.user.id,
			to: r.twoFactor.userId,
		}),
		recoveryCodes: r.many.recoveryCode({
			from: r.user.id,
			to: r.recoveryCode.userId,
		}),
		playerProfile: r.one.playerProfile({
			from: r.user.id,
			to: r.playerProfile.userId,
		}),
		skillStates: r.many.skillState({
			from: r.user.id,
			to: r.skillState.userId,
		}),
		gameSessions: r.many.gameSession({
			from: r.user.id,
			to: r.gameSession.userId,
		}),
		attempts: r.many.exerciseAttempt({
			from: r.user.id,
			to: r.exerciseAttempt.userId,
		}),
		ownedGroups: r.many.studyGroup({
			from: r.user.id,
			to: r.studyGroup.ownerId,
		}),
		groupMemberships: r.many.groupMember({
			from: r.user.id,
			to: r.groupMember.userId,
		}),
		trackProgress: r.many.userTrackProgress({
			from: r.user.id,
			to: r.userTrackProgress.userId,
		}),
		achievements: r.many.userAchievement({
			from: r.user.id,
			to: r.userAchievement.userId,
		}),
		hostedDuels: r.many.duel({
			from: r.user.id,
			to: r.duel.hostId,
		}),
		duelParticipations: r.many.duelParticipant({
			from: r.user.id,
			to: r.duelParticipant.userId,
		}),
		dailyResults: r.many.dailyChallengeResult({
			from: r.user.id,
			to: r.dailyChallengeResult.userId,
		}),
		cosmeticItems: r.many.userCosmeticItem({
			from: r.user.id,
			to: r.userCosmeticItem.userId,
		}),
		rewardTransactions: r.many.rewardTransaction({
			from: r.user.id,
			to: r.rewardTransaction.userId,
		}),
	},
	session: {
		user: r.one.user({
			from: r.session.userId,
			to: r.user.id,
		}),
	},
	account: {
		user: r.one.user({
			from: r.account.userId,
			to: r.user.id,
		}),
	},
	passkey: {
		user: r.one.user({
			from: r.passkey.userId,
			to: r.user.id,
		}),
	},
	twoFactor: {
		user: r.one.user({
			from: r.twoFactor.userId,
			to: r.user.id,
		}),
	},
	recoveryCode: {
		user: r.one.user({
			from: r.recoveryCode.userId,
			to: r.user.id,
		}),
	},
	playerProfile: {
		user: r.one.user({
			from: r.playerProfile.userId,
			to: r.user.id,
		}),
		selectedAvatar: r.one.cosmeticItem({
			from: r.playerProfile.selectedAvatarCode,
			to: r.cosmeticItem.code,
		}),
		selectedFrame: r.one.cosmeticItem({
			from: r.playerProfile.selectedFrameCode,
			to: r.cosmeticItem.code,
		}),
		selectedTitle: r.one.cosmeticItem({
			from: r.playerProfile.selectedTitleCode,
			to: r.cosmeticItem.code,
		}),
	},
	skillState: {
		user: r.one.user({
			from: r.skillState.userId,
			to: r.user.id,
		}),
	},
	studyGroup: {
		owner: r.one.user({
			from: r.studyGroup.ownerId,
			to: r.user.id,
		}),
		members: r.many.groupMember({
			from: r.studyGroup.id,
			to: r.groupMember.studyGroupId,
		}),
		sessions: r.many.gameSession({
			from: r.studyGroup.id,
			to: r.gameSession.studyGroupId,
		}),
	},
	groupMember: {
		group: r.one.studyGroup({
			from: r.groupMember.studyGroupId,
			to: r.studyGroup.id,
		}),
		user: r.one.user({
			from: r.groupMember.userId,
			to: r.user.id,
		}),
	},
	gameSession: {
		user: r.one.user({
			from: r.gameSession.userId,
			to: r.user.id,
		}),
		group: r.one.studyGroup({
			from: r.gameSession.studyGroupId,
			to: r.studyGroup.id,
		}),
		dailyChallenge: r.one.dailyChallenge({
			from: r.gameSession.dailyChallengeId,
			to: r.dailyChallenge.id,
		}),
		duel: r.one.duel({
			from: r.gameSession.duelId,
			to: r.duel.id,
		}),
		attempts: r.many.exerciseAttempt({
			from: r.gameSession.id,
			to: r.exerciseAttempt.gameSessionId,
		}),
		dailyResult: r.one.dailyChallengeResult({
			from: r.gameSession.id,
			to: r.dailyChallengeResult.gameSessionId,
		}),
		duelParticipant: r.one.duelParticipant({
			from: r.gameSession.id,
			to: r.duelParticipant.gameSessionId,
		}),
	},
	exerciseAttempt: {
		user: r.one.user({
			from: r.exerciseAttempt.userId,
			to: r.user.id,
		}),
		session: r.one.gameSession({
			from: r.exerciseAttempt.gameSessionId,
			to: r.gameSession.id,
		}),
	},
	dailyChallenge: {
		results: r.many.dailyChallengeResult({
			from: r.dailyChallenge.id,
			to: r.dailyChallengeResult.dailyChallengeId,
		}),
		sessions: r.many.gameSession({
			from: r.dailyChallenge.id,
			to: r.gameSession.dailyChallengeId,
		}),
	},
	dailyChallengeResult: {
		challenge: r.one.dailyChallenge({
			from: r.dailyChallengeResult.dailyChallengeId,
			to: r.dailyChallenge.id,
		}),
		user: r.one.user({
			from: r.dailyChallengeResult.userId,
			to: r.user.id,
		}),
		session: r.one.gameSession({
			from: r.dailyChallengeResult.gameSessionId,
			to: r.gameSession.id,
		}),
	},
	duel: {
		host: r.one.user({
			from: r.duel.hostId,
			to: r.user.id,
		}),
		participants: r.many.duelParticipant({
			from: r.duel.id,
			to: r.duelParticipant.duelId,
		}),
		sessions: r.many.gameSession({
			from: r.duel.id,
			to: r.gameSession.duelId,
		}),
	},
	duelParticipant: {
		duel: r.one.duel({
			from: r.duelParticipant.duelId,
			to: r.duel.id,
		}),
		user: r.one.user({
			from: r.duelParticipant.userId,
			to: r.user.id,
		}),
		session: r.one.gameSession({
			from: r.duelParticipant.gameSessionId,
			to: r.gameSession.id,
		}),
	},
	track: {
		steps: r.many.trackStep({
			from: r.track.id,
			to: r.trackStep.trackId,
		}),
		progress: r.many.userTrackProgress({
			from: r.track.id,
			to: r.userTrackProgress.trackId,
		}),
	},
	trackStep: {
		track: r.one.track({
			from: r.trackStep.trackId,
			to: r.track.id,
		}),
	},
	userTrackProgress: {
		user: r.one.user({
			from: r.userTrackProgress.userId,
			to: r.user.id,
		}),
		track: r.one.track({
			from: r.userTrackProgress.trackId,
			to: r.track.id,
		}),
	},
	achievement: {
		users: r.many.userAchievement({
			from: r.achievement.code,
			to: r.userAchievement.achievementCode,
		}),
		icon: r.one.cosmeticItem({
			from: r.achievement.iconCode,
			to: r.cosmeticItem.code,
		}),
	},
	userAchievement: {
		user: r.one.user({
			from: r.userAchievement.userId,
			to: r.user.id,
		}),
		achievement: r.one.achievement({
			from: r.userAchievement.achievementCode,
			to: r.achievement.code,
		}),
	},
	cosmeticItem: {
		owners: r.many.userCosmeticItem({
			from: r.cosmeticItem.code,
			to: r.userCosmeticItem.itemCode,
		}),
		achievements: r.many.achievement({
			from: r.cosmeticItem.code,
			to: r.achievement.iconCode,
		}),
	},
	userCosmeticItem: {
		user: r.one.user({
			from: r.userCosmeticItem.userId,
			to: r.user.id,
		}),
		item: r.one.cosmeticItem({
			from: r.userCosmeticItem.itemCode,
			to: r.cosmeticItem.code,
		}),
	},
	rewardTransaction: {
		user: r.one.user({
			from: r.rewardTransaction.userId,
			to: r.user.id,
		}),
	},
}));
