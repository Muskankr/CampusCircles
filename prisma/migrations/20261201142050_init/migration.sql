-- CreateTable
CREATE TABLE "CampusGate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "campusName" TEXT NOT NULL,
    "hostelName" TEXT NOT NULL,
    "gateLabel" TEXT NOT NULL,
    "landmark" TEXT NOT NULL,
    "walkTimeMins" INTEGER NOT NULL DEFAULT 3,
    "isSample" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Circle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mealType" TEXT NOT NULL,
    "hostelGateId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "restaurantName" TEXT NOT NULL,
    "cuisine" TEXT NOT NULL,
    "captainName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "cutoffAt" DATETIME NOT NULL,
    "targetBudget" INTEGER NOT NULL DEFAULT 600,
    "baseDeliveryFee" INTEGER NOT NULL DEFAULT 49,
    "platformFee" INTEGER NOT NULL DEFAULT 10,
    "packagingFee" INTEGER NOT NULL DEFAULT 15,
    "taxRateBps" INTEGER NOT NULL DEFAULT 500,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Circle_hostelGateId_fkey" FOREIGN KEY ("hostelGateId") REFERENCES "CampusGate" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CircleMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "circleId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "upiHandle" TEXT,
    "settled" BOOLEAN NOT NULL DEFAULT false,
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CircleMember_circleId_fkey" FOREIGN KEY ("circleId") REFERENCES "Circle" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CircleCartItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "circleId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Mains',
    "isVeg" BOOLEAN NOT NULL DEFAULT true,
    "unitPrice" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CircleCartItem_circleId_fkey" FOREIGN KEY ("circleId") REFERENCES "Circle" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CircleCartItem_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CircleMember" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Circle_code_key" ON "Circle"("code");

-- CreateIndex
CREATE INDEX "Circle_status_cutoffAt_idx" ON "Circle"("status", "cutoffAt");

-- CreateIndex
CREATE INDEX "Circle_hostelGateId_idx" ON "Circle"("hostelGateId");

-- CreateIndex
CREATE INDEX "CircleMember_circleId_idx" ON "CircleMember"("circleId");

-- CreateIndex
CREATE INDEX "CircleCartItem_circleId_idx" ON "CircleCartItem"("circleId");

-- CreateIndex
CREATE INDEX "CircleCartItem_memberId_idx" ON "CircleCartItem"("memberId");
