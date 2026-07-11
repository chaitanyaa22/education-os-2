-- CreateEnums
CREATE TYPE "QuizStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED');
CREATE TYPE "QuestionType" AS ENUM ('MCQ', 'SHORT_ANSWER');
CREATE TYPE "AttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'GRADED');

-- Quiz
CREATE TABLE "Quiz" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "grade" INTEGER NOT NULL,
    "status" "QuizStatus" NOT NULL DEFAULT 'DRAFT',
    "timeLimitMin" INTEGER,
    "totalMarks" DECIMAL(6,2) NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Quiz_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Quiz_institutionId_classGroupId_status_idx" ON "Quiz"("institutionId", "classGroupId", "status");

-- QuizQuestion
CREATE TABLE "QuizQuestion" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "type" "QuestionType" NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" JSONB,
    "correctOptionKey" TEXT,
    "modelAnswer" TEXT,
    "marks" DECIMAL(5,2) NOT NULL,
    "bloomLevel" TEXT NOT NULL,
    "reasoningType" TEXT NOT NULL,
    "learningOutcome" TEXT,
    CONSTRAINT "QuizQuestion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "QuizQuestion_quizId_idx" ON "QuizQuestion"("quizId");
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- QuizAttempt
CREATE TABLE "QuizAttempt" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "status" "AttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(3),
    "gradedAt" TIMESTAMP(3),
    "marksObtained" DECIMAL(6,2),
    "markRecordId" TEXT,
    CONSTRAINT "QuizAttempt_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "QuizAttempt_markRecordId_key" ON "QuizAttempt"("markRecordId");
CREATE UNIQUE INDEX "QuizAttempt_quizId_personId_key" ON "QuizAttempt"("quizId", "personId");
CREATE INDEX "QuizAttempt_institutionId_personId_idx" ON "QuizAttempt"("institutionId", "personId");
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- QuizResponse
CREATE TABLE "QuizResponse" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedOptionKey" TEXT,
    "answerText" TEXT,
    "isCorrect" BOOLEAN,
    "marksAwarded" DECIMAL(5,2),
    "aiFeedback" TEXT,
    "aiConfidence" DECIMAL(3,2),
    "gradedBy" TEXT,
    "teacherOverrideAt" TIMESTAMP(3),
    "processMeta" JSONB,
    CONSTRAINT "QuizResponse_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "QuizResponse_attemptId_questionId_key" ON "QuizResponse"("attemptId", "questionId");
ALTER TABLE "QuizResponse" ADD CONSTRAINT "QuizResponse_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "QuizAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuizResponse" ADD CONSTRAINT "QuizResponse_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "QuizQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
