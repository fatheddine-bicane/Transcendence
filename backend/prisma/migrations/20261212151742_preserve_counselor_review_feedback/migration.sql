BEGIN;

ALTER TABLE "counselors" RENAME COLUMN "status" TO "review_status";
ALTER TABLE "counselors" RENAME COLUMN "feedback" TO "review_feedback";

ALTER TABLE "counselors"
    ALTER COLUMN "review_feedback" TYPE TEXT[]
        USING CASE
            WHEN "review_feedback" IS NULL THEN ARRAY[]::TEXT[]
            ELSE ARRAY["review_feedback"]
        END,
    ALTER COLUMN "review_feedback" SET DEFAULT ARRAY[]::TEXT[],
    ALTER COLUMN "review_feedback" SET NOT NULL;

COMMIT;
