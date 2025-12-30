-- CreateEnum
CREATE TYPE "MacroState" AS ENUM ('INIT', 'ACTIVE_LOCATION', 'LOCATION_COMPLETED', 'WL_GRANTED');

-- CreateEnum
CREATE TYPE "LocationPhase" AS ENUM ('ENTER', 'LEGENDARY_PENDING', 'RESOURCE_GRIND', 'TASK_HOUSES_IN_PROGRESS', 'LOCATION_READY_TO_EXIT');

-- CreateEnum
CREATE TYPE "ClassType" AS ENUM ('FISHER', 'BREWER', 'MINER');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('INFO', 'WARNING', 'SUCCESS', 'EVENT');

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "macroState" "MacroState" NOT NULL DEFAULT 'INIT',
    "currentLocation" INTEGER NOT NULL DEFAULT 0,
    "locationPhase" "LocationPhase" NOT NULL DEFAULT 'ENTER',
    "playerClass" "ClassType",
    "taskHousesCompleted" INTEGER NOT NULL DEFAULT 0,
    "legendaryMinted" BOOLEAN NOT NULL DEFAULT false,
    "wlGranted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegendaryNFT" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "class" "ClassType" NOT NULL,
    "locationId" INTEGER NOT NULL,
    "itemName" TEXT NOT NULL,
    "txHash" TEXT NOT NULL,
    "mintedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "burned" BOOLEAN NOT NULL DEFAULT false,
    "burnedAt" TIMESTAMP(3),

    CONSTRAINT "LegendaryNFT_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerResource" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlayerResource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskHouse" (
    "id" TEXT NOT NULL,
    "locationId" INTEGER NOT NULL,
    "index" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "taskId" TEXT,
    "resourceRequirements" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "TaskHouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "taskType" TEXT NOT NULL,
    "targetUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerTaskHouseState" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "taskHouseId" TEXT NOT NULL,
    "resourcesSubmitted" BOOLEAN NOT NULL DEFAULT false,
    "taskActivated" BOOLEAN NOT NULL DEFAULT false,
    "proofSubmitted" BOOLEAN NOT NULL DEFAULT false,
    "proofHash" TEXT,
    "taskConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PlayerTaskHouseState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL DEFAULT 'INFO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "targetPlayers" TEXT NOT NULL DEFAULT 'all',

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerReadNotification" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerReadNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Player_walletAddress_key" ON "Player"("walletAddress");

-- CreateIndex
CREATE INDEX "Player_walletAddress_idx" ON "Player"("walletAddress");

-- CreateIndex
CREATE INDEX "Player_macroState_idx" ON "Player"("macroState");

-- CreateIndex
CREATE INDEX "Player_currentLocation_idx" ON "Player"("currentLocation");

-- CreateIndex
CREATE INDEX "LegendaryNFT_playerId_idx" ON "LegendaryNFT"("playerId");

-- CreateIndex
CREATE INDEX "LegendaryNFT_walletAddress_idx" ON "LegendaryNFT"("walletAddress");

-- CreateIndex
CREATE INDEX "LegendaryNFT_class_idx" ON "LegendaryNFT"("class");

-- CreateIndex
CREATE INDEX "PlayerResource_playerId_idx" ON "PlayerResource"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerResource_playerId_resourceType_key" ON "PlayerResource"("playerId", "resourceType");

-- CreateIndex
CREATE INDEX "TaskHouse_locationId_idx" ON "TaskHouse"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "TaskHouse_locationId_index_key" ON "TaskHouse"("locationId", "index");

-- CreateIndex
CREATE INDEX "PlayerTaskHouseState_playerId_idx" ON "PlayerTaskHouseState"("playerId");

-- CreateIndex
CREATE INDEX "PlayerTaskHouseState_taskHouseId_idx" ON "PlayerTaskHouseState"("taskHouseId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerTaskHouseState_playerId_taskHouseId_key" ON "PlayerTaskHouseState"("playerId", "taskHouseId");

-- CreateIndex
CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");

-- CreateIndex
CREATE INDEX "Notification_expiresAt_idx" ON "Notification"("expiresAt");

-- CreateIndex
CREATE INDEX "PlayerReadNotification_playerId_idx" ON "PlayerReadNotification"("playerId");

-- CreateIndex
CREATE INDEX "PlayerReadNotification_notificationId_idx" ON "PlayerReadNotification"("notificationId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerReadNotification_playerId_notificationId_key" ON "PlayerReadNotification"("playerId", "notificationId");

-- AddForeignKey
ALTER TABLE "LegendaryNFT" ADD CONSTRAINT "LegendaryNFT_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerResource" ADD CONSTRAINT "PlayerResource_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerTaskHouseState" ADD CONSTRAINT "PlayerTaskHouseState_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerTaskHouseState" ADD CONSTRAINT "PlayerTaskHouseState_taskHouseId_fkey" FOREIGN KEY ("taskHouseId") REFERENCES "TaskHouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerReadNotification" ADD CONSTRAINT "PlayerReadNotification_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerReadNotification" ADD CONSTRAINT "PlayerReadNotification_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "Notification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
