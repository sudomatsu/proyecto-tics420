-- CreateEnum
CREATE TYPE "ConsistencyStatus" AS ENUM ('DRAFT', 'BLOCKED', 'PASSED');

-- CreateTable
CREATE TABLE "ConsistencyReport" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" "ConsistencyStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "summary" TEXT NOT NULL DEFAULT '',
    "findings" JSONB NOT NULL DEFAULT '[]',
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsistencyReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConsistencyReport_projectId_key" ON "ConsistencyReport"("projectId");

-- AddForeignKey
ALTER TABLE "ConsistencyReport" ADD CONSTRAINT "ConsistencyReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsistencyReport" ADD CONSTRAINT "ConsistencyReport_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
