CREATE TYPE "VisitStudentLevel" AS ENUM ('middleSchool', 'highSchool');

CREATE TABLE "student_visit_registrations" (
    "id" TEXT NOT NULL,
    "student_level" "VisitStudentLevel" NOT NULL,
    "student_name" TEXT NOT NULL,
    "school_name" TEXT,
    "guardian_phone" TEXT,
    "admission_goals" JSONB NOT NULL,
    "target_school_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_visit_registrations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "student_visit_registrations_student_level_created_at_idx"
  ON "student_visit_registrations"("student_level", "created_at");
CREATE INDEX "student_visit_registrations_student_name_idx"
  ON "student_visit_registrations"("student_name");
