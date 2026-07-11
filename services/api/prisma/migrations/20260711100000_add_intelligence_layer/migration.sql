CREATE TYPE "SignalStatus" AS ENUM ('PROPOSED', 'APPROVED', 'DISMISSED');

CREATE TABLE "DevelopmentSignal" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "dimensionCode" TEXT NOT NULL,
    "subDimension" TEXT,
    "statement" VARCHAR(300) NOT NULL,
    "confidence" DECIMAL(3,2) NOT NULL,
    "rationale" TEXT NOT NULL,
    "theoryBasis" TEXT,
    "evidence" JSONB NOT NULL,
    "extractorVersion" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "windowEnd" TIMESTAMP(3) NOT NULL,
    "status" "SignalStatus" NOT NULL DEFAULT 'PROPOSED',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "editedStatement" TEXT,
    "approvedEventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DevelopmentSignal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DevelopmentSignal_approvedEventId_key" ON "DevelopmentSignal"("approvedEventId");
CREATE INDEX "DevelopmentSignal_institutionId_status_idx" ON "DevelopmentSignal"("institutionId", "status");
CREATE INDEX "DevelopmentSignal_personId_dimensionCode_idx" ON "DevelopmentSignal"("personId", "dimensionCode");

CREATE TABLE "ExtractionRun" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "personId" TEXT,
    "trigger" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "inputsCount" INTEGER NOT NULL DEFAULT 0,
    "signalsProposed" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "error" TEXT,
    CONSTRAINT "ExtractionRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ExtractionRun_institutionId_startedAt_idx" ON "ExtractionRun"("institutionId", "startedAt");
CREATE INDEX "ExtractionRun_personId_status_idx" ON "ExtractionRun"("personId", "status");

CREATE TABLE "LearnerSelfMap" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "bloomProfile" JSONB NOT NULL,
    "reasoningProfile" JSONB NOT NULL,
    "processMetrics" JSONB NOT NULL,
    "dominantPatterns" TEXT[],
    "strengthDimensions" TEXT[],
    "growthEdges" TEXT[],
    "currentFocus" TEXT,
    "sourceCounts" JSONB NOT NULL,
    "lastRebuiltAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearnerSelfMap_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LearnerSelfMap_personId_key" ON "LearnerSelfMap"("personId");
CREATE INDEX "LearnerSelfMap_institutionId_idx" ON "LearnerSelfMap"("institutionId");
