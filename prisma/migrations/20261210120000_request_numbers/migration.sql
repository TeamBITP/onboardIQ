BEGIN;
ALTER TABLE "OnboardingTask" ADD COLUMN "requestNumber" SERIAL NOT NULL;
CREATE UNIQUE INDEX "OnboardingTask_requestNumber_key" ON "OnboardingTask"("requestNumber");
COMMIT;
