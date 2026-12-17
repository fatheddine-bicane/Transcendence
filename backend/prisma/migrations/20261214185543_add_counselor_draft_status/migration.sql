-- AlterEnum
ALTER TYPE "counselors_review_status" ADD VALUE 'DRAFT';

-- AlterEnum
ALTER TYPE "gender" ADD VALUE 'OTHER';

-- AlterTable
ALTER TABLE "counselors" ALTER COLUMN "review_status" SET DEFAULT 'DRAFT';
