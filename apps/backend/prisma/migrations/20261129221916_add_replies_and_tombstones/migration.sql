-- AlterTable
ALTER TABLE "quack" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "parentId" TEXT,
ALTER COLUMN "text" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "quack_parentId_idx" ON "quack"("parentId");

-- AddForeignKey
ALTER TABLE "quack" ADD CONSTRAINT "quack_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "quack"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddCheckConstraint (hand-written: Prisma can't express it).
-- A deleted quack is a tombstone: it keeps no text and no mood, and a quack
-- without text must be deleted. See docs/adr/0001-deleted-quacks-leave-a-tombstone.md
ALTER TABLE "quack" ADD CONSTRAINT "quack_deleted_has_no_content" CHECK (
  ("deletedAt" IS NULL AND "text" IS NOT NULL)
  OR ("deletedAt" IS NOT NULL AND "text" IS NULL AND "mood" IS NULL)
);
