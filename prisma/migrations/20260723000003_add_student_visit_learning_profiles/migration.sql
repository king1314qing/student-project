ALTER TABLE "student_visit_registrations"
  ADD COLUMN "learning_profile" JSONB NOT NULL DEFAULT '{}'::jsonb;
