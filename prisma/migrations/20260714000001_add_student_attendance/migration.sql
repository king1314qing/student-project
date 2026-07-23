CREATE TYPE "AttendanceStatus" AS ENUM ('signedIn', 'cancelled');

CREATE TABLE "student_attendances" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'signedIn',
    "signed_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_attendances_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "student_attendances_student_id_date_key" ON "student_attendances"("student_id", "date");
CREATE INDEX "student_attendances_date_status_idx" ON "student_attendances"("date", "status");

ALTER TABLE "student_attendances" ADD CONSTRAINT "student_attendances_student_id_fkey"
  FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
