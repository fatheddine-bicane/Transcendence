-- AlterEnum
ALTER TYPE "document_type" ADD VALUE 'PROFILE_PICTURE';

-- AlterTable
ALTER TABLE "documents" ADD COLUMN "user_id" INTEGER;

UPDATE "documents" d
SET "user_id" = c."user_id"
FROM "counselors" c
WHERE d."counselor_id" = c."id";

ALTER TABLE "documents" ALTER COLUMN "user_id" SET NOT NULL;
ALTER TABLE "documents" ALTER COLUMN "counselor_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
