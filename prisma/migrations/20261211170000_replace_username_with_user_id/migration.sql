-- Backfill stable user IDs before removing the username identity column.
ALTER TABLE "TeamMessage" ADD COLUMN "senderUserId" TEXT;
ALTER TABLE "TeamMessage" ADD COLUMN "recipientUserId" TEXT;
UPDATE "TeamMessage" message
SET "senderUserId" = account."id"
FROM "User" account
WHERE message."senderUsername" = account."username";
UPDATE "TeamMessage" message
SET "recipientUserId" = account."id"
FROM "User" account
WHERE message."recipientUsername" = account."username";

ALTER TABLE "EmployeeProfile" ADD COLUMN "userId" TEXT;
UPDATE "EmployeeProfile" profile
SET "userId" = account."id"
FROM "User" account
WHERE profile."username" = account."username";
ALTER TABLE "EmployeeProfile" DROP CONSTRAINT "EmployeeProfile_pkey";
ALTER TABLE "EmployeeProfile" DROP CONSTRAINT IF EXISTS "EmployeeProfile_username_fkey";
ALTER TABLE "EmployeeProfile" DROP COLUMN "username";
ALTER TABLE "EmployeeProfile" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_pkey" PRIMARY KEY ("userId");
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OnboardingCompletion" ADD COLUMN "userId" TEXT;
UPDATE "OnboardingCompletion" completion
SET "userId" = account."id"
FROM "User" account
WHERE completion."username" = account."username";
ALTER TABLE "OnboardingCompletion" DROP CONSTRAINT "OnboardingCompletion_pkey";
ALTER TABLE "OnboardingCompletion" DROP COLUMN "username";
ALTER TABLE "OnboardingCompletion" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "OnboardingCompletion" ADD CONSTRAINT "OnboardingCompletion_pkey" PRIMARY KEY ("userId", "step");

UPDATE "OnboardingTask" task
SET "owner" = account."id"
FROM "User" account
WHERE task."owner" = account."username";

DROP INDEX IF EXISTS "TeamMessage_recipientUsername_createdAt_idx";
DROP INDEX IF EXISTS "TeamMessage_senderUsername_createdAt_idx";
ALTER TABLE "TeamMessage" DROP COLUMN "senderUsername";
ALTER TABLE "TeamMessage" DROP COLUMN "recipientUsername";
CREATE INDEX "TeamMessage_recipientUserId_createdAt_idx" ON "TeamMessage"("recipientUserId", "createdAt");
CREATE INDEX "TeamMessage_senderUserId_createdAt_idx" ON "TeamMessage"("senderUserId", "createdAt");

ALTER TABLE "User" DROP COLUMN "username";
