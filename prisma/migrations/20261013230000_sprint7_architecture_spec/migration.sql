-- CreateEnum
CREATE TYPE "ArchitectureSpecStatus" AS ENUM ('DRAFT', 'APPROVED');

-- CreateTable
CREATE TABLE "ArchitectureSpec" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" "ArchitectureSpecStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "explanation" TEXT NOT NULL DEFAULT '',
    "catalog" JSONB NOT NULL DEFAULT '[]',
    "selectedId" TEXT NOT NULL DEFAULT '',
    "stack" JSONB NOT NULL DEFAULT '{}',
    "observability" JSONB NOT NULL DEFAULT '{}',
    "security" JSONB NOT NULL DEFAULT '{}',
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArchitectureSpec_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ArchitectureSpec_projectId_key" ON "ArchitectureSpec"("projectId");

-- AddForeignKey
ALTER TABLE "ArchitectureSpec" ADD CONSTRAINT "ArchitectureSpec_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchitectureSpec" ADD CONSTRAINT "ArchitectureSpec_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
