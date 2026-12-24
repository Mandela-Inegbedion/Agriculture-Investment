ALTER TABLE "BitcoinPayment"
ADD COLUMN "proofImageData" TEXT,
ADD COLUMN "proofSubmittedAt" TIMESTAMP(3);

UPDATE "InvestmentPlan"
SET "projectedReturnInfo" = jsonb_set("projectedReturnInfo", '{description}', '"Contact AgroNuvia for current return terms."'::jsonb)
WHERE "projectedReturnInfo"->>'description' = 'Project-specific assumptions are not yet published.';
