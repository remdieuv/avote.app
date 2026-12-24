-- V1I.C — Libre-service Quiz avancé. Migration additive, non destructive.
-- Aucune réécriture des votes historiques. Aucun ALTER de PollType.
-- Colonnes optionnelles / défauts sûrs : les quiz et tentatives A+B restent valides.

ALTER TABLE "AdvancedQuiz" ADD COLUMN "participationOpen" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AdvancedQuiz" ADD COLUMN "scheduledOpenAt" TIMESTAMP(3);
ALTER TABLE "AdvancedQuiz" ADD COLUMN "scheduledCloseAt" TIMESTAMP(3);

ALTER TABLE "AdvancedQuizAttempt" ADD COLUMN "voterSessionId" TEXT;
ALTER TABLE "AdvancedQuizAttempt" ADD COLUMN "userId" TEXT;

CREATE INDEX "AdvancedQuizAttempt_voterSessionId_idx" ON "AdvancedQuizAttempt"("voterSessionId");
CREATE INDEX "AdvancedQuizAttempt_userId_idx" ON "AdvancedQuizAttempt"("userId");
