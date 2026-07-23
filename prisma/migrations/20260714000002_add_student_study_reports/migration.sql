CREATE TABLE "student_study_reports" (
    "id" TEXT NOT NULL,
    "knowledge_base_id" TEXT NOT NULL,
    "report_date" DATE NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "student_study_reports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "student_study_reports_knowledge_base_id_report_date_idx"
  ON "student_study_reports"("knowledge_base_id", "report_date");

ALTER TABLE "student_study_reports" ADD CONSTRAINT "student_study_reports_knowledge_base_id_fkey"
  FOREIGN KEY ("knowledge_base_id") REFERENCES "student_knowledge_bases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
