ALTER TABLE "InvestmentPlan" RENAME COLUMN "durationMonths" TO "durationWeeks";
UPDATE "InvestmentPlan" SET "durationWeeks" = 4;
