-- CreateEnum
CREATE TYPE "counselors_approved_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "counselors" ADD COLUMN     "feedback" TEXT,
ADD COLUMN     "status" "counselors_approved_status" NOT NULL DEFAULT 'PENDING';
