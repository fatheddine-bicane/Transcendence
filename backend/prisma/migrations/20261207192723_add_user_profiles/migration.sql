/*
  Warnings:

  - You are about to drop the column `bio` on the `counselors` table. All the data in the column will be lost.
  - You are about to drop the column `gender` on the `counselors` table. All the data in the column will be lost.
  - You are about to drop the `counselor_languages` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `patient_languages` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "counselor_languages" DROP CONSTRAINT "counselor_languages_counselor_id_fkey";

-- DropForeignKey
ALTER TABLE "counselor_languages" DROP CONSTRAINT "counselor_languages_language_id_fkey";

-- DropForeignKey
ALTER TABLE "patient_languages" DROP CONSTRAINT "patient_languages_language_id_fkey";

-- DropForeignKey
ALTER TABLE "patient_languages" DROP CONSTRAINT "patient_languages_patient_id_fkey";

-- AlterTable
ALTER TABLE "counselors" DROP COLUMN "bio",
DROP COLUMN "gender";

-- DropTable
DROP TABLE "counselor_languages";

-- DropTable
DROP TABLE "patient_languages";

-- CreateTable
CREATE TABLE "profiles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "gender" "gender",
    "bio" TEXT,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_languages" (
    "profile_id" INTEGER NOT NULL,
    "language_id" INTEGER NOT NULL,

    CONSTRAINT "profile_languages_pkey" PRIMARY KEY ("profile_id","language_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_user_id_key" ON "profiles"("user_id");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_languages" ADD CONSTRAINT "profile_languages_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_languages" ADD CONSTRAINT "profile_languages_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
