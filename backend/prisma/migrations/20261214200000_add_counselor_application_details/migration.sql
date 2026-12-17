CREATE TYPE "remote_modality" AS ENUM ('SECURE_VIDEO', 'AUDIO_ONLY', 'SECURE_MESSAGING');

ALTER TABLE "counselors"
    ADD COLUMN "legal_full_name" VARCHAR(300),
    ADD COLUMN "professional_title" VARCHAR(150),
    ADD COLUMN "license_number" VARCHAR(100),
    ADD COLUMN "city" VARCHAR(150),
    ADD COLUMN "other_specialties" TEXT,
    ADD COLUMN "modalities" "remote_modality"[] NOT NULL DEFAULT ARRAY[]::"remote_modality"[];
