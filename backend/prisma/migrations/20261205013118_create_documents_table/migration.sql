-- CreateEnum
CREATE TYPE "document_type" AS ENUM ('PROFESSIONAL_LICENCE', 'ID_CARD', 'BACKGROUND_CHECK', 'THERAPY_WORKSPACE');

-- CreateEnum
CREATE TYPE "document_status" AS ENUM ('PENDING', 'UPLOADED');

-- DropIndex
DROP INDEX "appointments_slot_id_key";

-- CreateTable
CREATE TABLE "documents" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255),
    "document_type" "document_type" NOT NULL,
    "object_key" VARCHAR(1024) NOT NULL,
    "status" "document_status" NOT NULL DEFAULT 'PENDING',
    "counselor_id" INTEGER NOT NULL,
    "appointment_id" INTEGER,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "counselors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
