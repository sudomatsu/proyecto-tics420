-- CreateEnum
CREATE TYPE "FrontendSpecStatus" AS ENUM ('DRAFT', 'APPROVED');

-- CreateTable
CREATE TABLE "FrontendSpec" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" "FrontendSpecStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "explanation" TEXT NOT NULL DEFAULT '',
    "screens" JSONB NOT NULL DEFAULT '[]',
    "navigations" JSONB NOT NULL DEFAULT '[]',
    "mockups" JSONB NOT NULL DEFAULT '[]',
    "actionMatrix" JSONB NOT NULL DEFAULT '[]',
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FrontendSpec_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FrontendSpec_projectId_key" ON "FrontendSpec"("projectId");

-- AddForeignKey
ALTER TABLE "FrontendSpec" ADD CONSTRAINT "FrontendSpec_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FrontendSpec" ADD CONSTRAINT "FrontendSpec_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
