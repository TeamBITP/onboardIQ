ALTER TABLE "TeamMessage"
ADD COLUMN "recipientUsername" TEXT,
ADD COLUMN "requestId" TEXT,
ADD COLUMN "readAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "TeamMessage_requestId_key" ON "TeamMessage"("requestId");
CREATE INDEX "TeamMessage_recipientUsername_createdAt_idx" ON "TeamMessage"("recipientUsername", "createdAt");
CREATE INDEX "TeamMessage_senderUsername_createdAt_idx" ON "TeamMessage"("senderUsername", "createdAt");
