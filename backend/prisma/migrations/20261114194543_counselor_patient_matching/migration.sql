-- CreateEnum
CREATE TYPE "gender" AS ENUM ('FEMALE', 'MALE', 'OTHER');

-- AlterTable
ALTER TABLE "counselors" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "exp_years" INTEGER,
ADD COLUMN     "gender" "gender",
ADD COLUMN     "price" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "specialties" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "specialties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "languages" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counselor_specialties" (
    "counselor_id" INTEGER NOT NULL,
    "specialty_id" INTEGER NOT NULL,

    CONSTRAINT "counselor_specialties_pkey" PRIMARY KEY ("counselor_id","specialty_id")
);

-- CreateTable
CREATE TABLE "counselor_languages" (
    "counselor_id" INTEGER NOT NULL,
    "language_id" INTEGER NOT NULL,

    CONSTRAINT "counselor_languages_pkey" PRIMARY KEY ("counselor_id","language_id")
);

-- CreateTable
CREATE TABLE "patient_languages" (
    "patient_id" INTEGER NOT NULL,
    "language_id" INTEGER NOT NULL,

    CONSTRAINT "patient_languages_pkey" PRIMARY KEY ("patient_id","language_id")
);

-- CreateTable
CREATE TABLE "patient_preferences" (
    "id" SERIAL NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "primary_concern_id" INTEGER NOT NULL,
    "preferred_gender" "gender",
    "max_budget" DECIMAL(10,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "specialties_name_key" ON "specialties"("name");

-- CreateIndex
CREATE UNIQUE INDEX "languages_name_key" ON "languages"("name");

-- AddForeignKey
ALTER TABLE "counselor_specialties" ADD CONSTRAINT "counselor_specialties_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "counselors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counselor_specialties" ADD CONSTRAINT "counselor_specialties_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counselor_languages" ADD CONSTRAINT "counselor_languages_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "counselors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counselor_languages" ADD CONSTRAINT "counselor_languages_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_languages" ADD CONSTRAINT "patient_languages_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_languages" ADD CONSTRAINT "patient_languages_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_preferences" ADD CONSTRAINT "patient_preferences_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_preferences" ADD CONSTRAINT "patient_preferences_primary_concern_id_fkey" FOREIGN KEY ("primary_concern_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
