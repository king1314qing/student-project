CREATE TYPE "StudentStatus" AS ENUM ('active', 'prospective', 'graduated', 'withdrawn');
CREATE TYPE "Gender" AS ENUM ('male', 'female', 'undisclosed');

CREATE TABLE "students" (
    "id" TEXT NOT NULL,
    "student_number" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "gender" "Gender",
    "date_of_birth" DATE,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "guardian_name" TEXT,
    "guardian_phone" TEXT,
    "guardian_relation" TEXT,
    "enrollment_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "program" TEXT,
    "class_name" TEXT,
    "status" "StudentStatus" NOT NULL DEFAULT 'active',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "students_student_number_key" ON "students"("student_number");
CREATE UNIQUE INDEX "students_email_key" ON "students"("email");
CREATE INDEX "students_full_name_idx" ON "students"("full_name");
CREATE INDEX "students_status_idx" ON "students"("status");
CREATE INDEX "students_class_name_idx" ON "students"("class_name");
CREATE INDEX "students_deleted_at_idx" ON "students"("deleted_at");
