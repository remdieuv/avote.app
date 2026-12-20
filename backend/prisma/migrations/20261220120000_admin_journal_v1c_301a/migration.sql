-- V1C.3.01A — journal administratif append-only.
-- Migration additive : aucune table existante n’est modifiée.
-- Distinct des journaux de modération et d’ActivationLedger.

CREATE TABLE IF NOT EXISTS "AdminJournalEntry" (
  "id" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actorUserId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT,
  "previousValue" TEXT,
  "newValue" TEXT,
  "reason" TEXT,
  "result" TEXT NOT NULL,
  "technicalRef" TEXT,
  CONSTRAINT "AdminJournalEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AdminJournalEntry_createdAt_idx"
  ON "AdminJournalEntry"("createdAt");

CREATE INDEX IF NOT EXISTS "AdminJournalEntry_actorUserId_createdAt_idx"
  ON "AdminJournalEntry"("actorUserId", "createdAt");

CREATE INDEX IF NOT EXISTS "AdminJournalEntry_action_createdAt_idx"
  ON "AdminJournalEntry"("action", "createdAt");

CREATE INDEX IF NOT EXISTS "AdminJournalEntry_targetType_targetId_idx"
  ON "AdminJournalEntry"("targetType", "targetId");

CREATE INDEX IF NOT EXISTS "AdminJournalEntry_result_createdAt_idx"
  ON "AdminJournalEntry"("result", "createdAt");
