ALTER TABLE "students"
  ADD COLUMN "school_name" TEXT,
  ADD COLUMN "grade_level" TEXT,
  ADD COLUMN "enrollment_source" TEXT,
  ADD COLUMN "advisor_name" TEXT,
  ADD COLUMN "follow_up_at" DATE,
  ADD COLUMN "learning_goals" TEXT,
  ADD COLUMN "emergency_name" TEXT,
  ADD COLUMN "emergency_phone" TEXT,
  ADD COLUMN "emergency_relation" TEXT;

CREATE INDEX "students_school_name_idx" ON "students"("school_name");
CREATE INDEX "students_advisor_name_idx" ON "students"("advisor_name");
