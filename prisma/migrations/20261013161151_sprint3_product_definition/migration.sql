-- CreateEnum
CREATE TYPE "DefinitionStatus" AS ENUM ('DRAFT', 'BLOCKED', 'READY');

-- CreateEnum
CREATE TYPE "BlockerSeverity" AS ENUM ('BLOCKING', 'OPEN');

-- CreateEnum
CREATE TYPE "BlockerStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateTable
CREATE TABLE "ProductDefinition" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" "DefinitionStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "sections" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlockingQuestion" (
    "id" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "severity" "BlockerSeverity" NOT NULL,
    "status" "BlockerStatus" NOT NULL DEFAULT 'OPEN',
    "answer" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockingQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductDefinition_projectId_key" ON "ProductDefinition"("projectId");

-- CreateIndex
CREATE INDEX "BlockingQuestion_definitionId_status_idx" ON "BlockingQuestion"("definitionId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BlockingQuestion_definitionId_code_key" ON "BlockingQuestion"("definitionId", "code");

-- AddForeignKey
ALTER TABLE "ProductDefinition" ADD CONSTRAINT "ProductDefinition_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlockingQuestion" ADD CONSTRAINT "BlockingQuestion_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "ProductDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
