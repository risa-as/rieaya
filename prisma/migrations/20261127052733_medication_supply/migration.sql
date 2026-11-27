-- AlterTable
ALTER TABLE "Medication" ADD COLUMN     "packSize" DOUBLE PRECISION,
ADD COLUMN     "packUnit" TEXT;

-- AlterTable
ALTER TABLE "Patient" ADD COLUMN     "nextRefillAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PatientMedication" ADD COLUMN     "asNeeded" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "defaultPacks" DOUBLE PRECISION,
ADD COLUMN     "doseAmount" DOUBLE PRECISION,
ADD COLUMN     "timesPerDay" INTEGER;

-- CreateTable
CREATE TABLE "DispensingItem" (
    "id" TEXT NOT NULL,
    "dispensingId" TEXT NOT NULL,
    "medicationId" TEXT,
    "packs" DOUBLE PRECISION NOT NULL,
    "units" DOUBLE PRECISION,

    CONSTRAINT "DispensingItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DispensingItem_medicationId_idx" ON "DispensingItem"("medicationId");

-- CreateIndex
CREATE INDEX "DispensingItem_dispensingId_idx" ON "DispensingItem"("dispensingId");

-- AddForeignKey
ALTER TABLE "DispensingItem" ADD CONSTRAINT "DispensingItem_dispensingId_fkey" FOREIGN KEY ("dispensingId") REFERENCES "Dispensing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DispensingItem" ADD CONSTRAINT "DispensingItem_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "Medication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- موعد الاستلام للمرضى الحاليين: نفس الحساب القديم (آخر صرف + مدة الصرف) حتى لا تتغير مواعيدهم
UPDATE "Patient"
SET "nextRefillAt" = "lastDispensedAt" + ("refillIntervalDays" * INTERVAL '1 day')
WHERE "lastDispensedAt" IS NOT NULL;
