-- AlterTable
ALTER TABLE "Circle" ADD COLUMN "minParticipants" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "Circle" ADD COLUMN "orderStage" TEXT NOT NULL DEFAULT 'COLLECTING';

-- AlterTable
ALTER TABLE "CircleMember" ADD COLUMN "pickedUp" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "CircleCartItem_circleId_memberId_menuItemId_key" ON "CircleCartItem"("circleId", "memberId", "menuItemId");
