UPDATE "users" AS u
SET "city" = c."city"
FROM "counselors" AS c
WHERE c."user_id" = u."id"
  AND u."city" IS NULL
  AND c."city" IS NOT NULL;

ALTER TABLE "counselors"
    DROP COLUMN "city";
