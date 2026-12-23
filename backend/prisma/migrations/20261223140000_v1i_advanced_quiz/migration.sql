-- V1I.A+B — Quiz avancé. Migration additive.
-- Aucune réécriture des votes historiques. Aucun ALTER de PollType.

CREATE TYPE "AdvancedQuizStatus" AS ENUM ('DRAFT', 'READY', 'RUNNING', 'FINISHED');
CREATE TYPE "AdvancedQuizPlayMode" AS ENUM ('KNOWLEDGE', 'TIMED', 'COMPETITION');
CREATE TYPE "AdvancedQuizCorrectionPolicy" AS ENUM ('AFTER_EACH_QUESTION', 'AFTER_QUIZ', 'AFTER_SS_CLOSE', 'NEVER');
CREATE TYPE "AdvancedQuizIdentityMode" AS ENUM ('GENERATED_PSEUDO', 'CHOSEN_PSEUDO', 'VERIFIED_ACCOUNT');
CREATE TYPE "AdvancedQuizAttemptStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'INCOMPLETE');
CREATE TYPE "AdvancedQuizClockScope" AS ENUM ('ATTEMPT', 'RUN');

CREATE TABLE "AdvancedQuiz" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "coverUrl" TEXT,
    "introMessage" TEXT,
    "endMessage" TEXT,
    "status" "AdvancedQuizStatus" NOT NULL DEFAULT 'DRAFT',
    "stoppedEarly" BOOLEAN NOT NULL DEFAULT false,
    "playlistOrder" INTEGER NOT NULL DEFAULT 0,
    "playMode" "AdvancedQuizPlayMode" NOT NULL DEFAULT 'KNOWLEDGE',
    "defaultPoints" INTEGER NOT NULL DEFAULT 100,
    "timerEnabled" BOOLEAN NOT NULL DEFAULT false,
    "defaultTimerSec" INTEGER,
    "shuffleAnswers" BOOLEAN NOT NULL DEFAULT false,
    "shuffleQuestions" BOOLEAN NOT NULL DEFAULT false,
    "correctionPolicy" "AdvancedQuizCorrectionPolicy" NOT NULL DEFAULT 'AFTER_QUIZ',
    "identityMode" "AdvancedQuizIdentityMode" NOT NULL DEFAULT 'GENERATED_PSEUDO',
    "maxAttempts" INTEGER NOT NULL DEFAULT 1,
    "allowTrainingAttempts" BOOLEAN NOT NULL DEFAULT false,
    "rankingVisibility" TEXT NOT NULL DEFAULT 'PRIVATE',
    "rankingPublishMode" TEXT NOT NULL DEFAULT 'MANUAL',
    "participationClosedAt" TIMESTAMP(3),
    "finalizeDeadlineAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvancedQuiz_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdvancedQuizQuestion" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "points" INTEGER,
    "timerSec" INTEGER,
    "explanation" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvancedQuizQuestion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdvancedQuizRun" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "isTest" BOOLEAN NOT NULL DEFAULT true,
    "currentQuestionId" TEXT,
    "questionOpenedAt" TIMESTAMP(3),
    "questionExpiresAt" TIMESTAMP(3),
    "questionClosedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvancedQuizRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdvancedQuizAttempt" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "runId" TEXT,
    "isTest" BOOLEAN NOT NULL DEFAULT true,
    "participantKey" TEXT NOT NULL,
    "displayName" TEXT,
    "identityMode" "AdvancedQuizIdentityMode" NOT NULL DEFAULT 'GENERATED_PSEUDO',
    "attemptNumber" INTEGER NOT NULL,
    "status" "AdvancedQuizAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "official" BOOLEAN NOT NULL DEFAULT false,
    "disqualified" BOOLEAN NOT NULL DEFAULT false,
    "disqualifiedAt" TIMESTAMP(3),
    "questionOrder" JSONB NOT NULL,
    "optionOrders" JSONB NOT NULL,
    "currentIndex" INTEGER NOT NULL DEFAULT 0,
    "score" INTEGER NOT NULL DEFAULT 0,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "correctTimeMs" INTEGER NOT NULL DEFAULT 0,
    "clockScope" "AdvancedQuizClockScope" NOT NULL DEFAULT 'ATTEMPT',
    "questionOpenedAt" TIMESTAMP(3),
    "questionExpiresAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "participationClosedAt" TIMESTAMP(3),
    "finalizeDeadlineAt" TIMESTAMP(3),

    CONSTRAINT "AdvancedQuizAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdvancedQuizAnswer" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "optionIds" JSONB NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "elapsedMs" INTEGER NOT NULL DEFAULT 0,
    "expired" BOOLEAN NOT NULL DEFAULT false,
    "correct" BOOLEAN NOT NULL DEFAULT false,
    "points" INTEGER NOT NULL DEFAULT 0,
    "bonus" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AdvancedQuizAnswer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdvancedQuiz_eventId_playlistOrder_idx" ON "AdvancedQuiz"("eventId", "playlistOrder");
CREATE INDEX "AdvancedQuiz_eventId_status_idx" ON "AdvancedQuiz"("eventId", "status");
CREATE UNIQUE INDEX "AdvancedQuizQuestion_pollId_key" ON "AdvancedQuizQuestion"("pollId");
CREATE UNIQUE INDEX "AdvancedQuizQuestion_quizId_position_key" ON "AdvancedQuizQuestion"("quizId", "position");
CREATE INDEX "AdvancedQuizQuestion_quizId_idx" ON "AdvancedQuizQuestion"("quizId");
CREATE INDEX "AdvancedQuizRun_quizId_isTest_idx" ON "AdvancedQuizRun"("quizId", "isTest");
CREATE UNIQUE INDEX "AdvancedQuizAttempt_quizId_participantKey_attemptNumber_isTest_key" ON "AdvancedQuizAttempt"("quizId", "participantKey", "attemptNumber", "isTest");
CREATE INDEX "AdvancedQuizAttempt_quizId_isTest_status_idx" ON "AdvancedQuizAttempt"("quizId", "isTest", "status");
CREATE INDEX "AdvancedQuizAttempt_quizId_official_idx" ON "AdvancedQuizAttempt"("quizId", "official");
CREATE UNIQUE INDEX "AdvancedQuizAnswer_attemptId_questionId_key" ON "AdvancedQuizAnswer"("attemptId", "questionId");
CREATE INDEX "AdvancedQuizAnswer_pollId_idx" ON "AdvancedQuizAnswer"("pollId");

ALTER TABLE "AdvancedQuiz" ADD CONSTRAINT "AdvancedQuiz_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvancedQuizQuestion" ADD CONSTRAINT "AdvancedQuizQuestion_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "AdvancedQuiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvancedQuizQuestion" ADD CONSTRAINT "AdvancedQuizQuestion_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "Poll"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvancedQuizRun" ADD CONSTRAINT "AdvancedQuizRun_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "AdvancedQuiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvancedQuizAttempt" ADD CONSTRAINT "AdvancedQuizAttempt_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "AdvancedQuiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvancedQuizAttempt" ADD CONSTRAINT "AdvancedQuizAttempt_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AdvancedQuizRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AdvancedQuizAnswer" ADD CONSTRAINT "AdvancedQuizAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "AdvancedQuizAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvancedQuizAnswer" ADD CONSTRAINT "AdvancedQuizAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AdvancedQuizQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
