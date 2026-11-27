-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "excludedPatientIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
