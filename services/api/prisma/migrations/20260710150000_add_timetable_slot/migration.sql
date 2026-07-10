CREATE TABLE "TimetableSlot" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "periodNo" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "teacherId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TimetableSlot_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TimetableSlot_classGroupId_dayOfWeek_periodNo_key" ON "TimetableSlot"("classGroupId", "dayOfWeek", "periodNo");
CREATE INDEX "TimetableSlot_institutionId_classGroupId_idx" ON "TimetableSlot"("institutionId", "classGroupId");
CREATE INDEX "TimetableSlot_teacherId_idx" ON "TimetableSlot"("teacherId");
