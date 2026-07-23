CREATE TYPE "KnowledgeEntrySource" AS ENUM ('profile', 'studyReport', 'attendance');

CREATE TABLE "student_knowledge_entries" (
    "id" TEXT NOT NULL,
    "knowledge_base_id" TEXT NOT NULL,
    "source" "KnowledgeEntrySource" NOT NULL,
    "source_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_knowledge_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "student_knowledge_entries_knowledge_base_id_source_key_key"
  ON "student_knowledge_entries"("knowledge_base_id", "source_key");
CREATE INDEX "student_knowledge_entries_knowledge_base_id_source_updated_at_idx"
  ON "student_knowledge_entries"("knowledge_base_id", "source", "updated_at");

ALTER TABLE "student_knowledge_entries" ADD CONSTRAINT "student_knowledge_entries_knowledge_base_id_fkey"
  FOREIGN KEY ("knowledge_base_id") REFERENCES "student_knowledge_bases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "student_knowledge_entries" (
  "id", "knowledge_base_id", "source", "source_key", "title", "content", "metadata", "created_at", "updated_at"
)
SELECT
  md5('student-knowledge-entry:profile:' || kb.id),
  kb.id,
  'profile'::"KnowledgeEntrySource",
  'student-profile',
  s.full_name || ' · 学生档案',
  kb.content,
  kb.metadata,
  kb.created_at,
  kb.updated_at
FROM "student_knowledge_bases" kb
JOIN "students" s ON s.id = kb.student_id;

INSERT INTO "student_knowledge_entries" (
  "id", "knowledge_base_id", "source", "source_key", "title", "content", "metadata", "created_at", "updated_at"
)
SELECT
  md5('student-knowledge-entry:study-report:' || r.id),
  r.knowledge_base_id,
  'studyReport'::"KnowledgeEntrySource",
  'study-report:' || r.id,
  s.full_name || ' · 学习报告 · ' || r.report_date::text,
  r.content,
  jsonb_build_object(
    'studentId', s.id,
    'studentNumber', s.student_number,
    'fullName', s.full_name,
    'reportId', r.id,
    'reportDate', r.report_date,
    'fileName', r.file_name,
    'mimeType', r.mime_type,
    'fileSize', r.file_size
  ),
  r.created_at,
  r.created_at
FROM "student_study_reports" r
JOIN "student_knowledge_bases" kb ON kb.id = r.knowledge_base_id
JOIN "students" s ON s.id = kb.student_id;

INSERT INTO "student_knowledge_entries" (
  "id", "knowledge_base_id", "source", "source_key", "title", "content", "metadata", "created_at", "updated_at"
)
SELECT
  md5('student-knowledge-entry:attendance:' || a.student_id || ':' || a.date::text),
  kb.id,
  'attendance'::"KnowledgeEntrySource",
  'attendance:' || a.date::text,
  s.full_name || ' · 签到 · ' || a.date::text,
  concat_ws(E'\n', '# ' || s.full_name || ' 的签到记录', '', '- 日期：' || a.date::text, '- 状态：' || CASE WHEN a.status = 'signedIn' THEN '已签到' ELSE '已取消签到' END),
  jsonb_build_object(
    'studentId', s.id,
    'studentNumber', s.student_number,
    'fullName', s.full_name,
    'attendanceDate', a.date,
    'status', a.status,
    'signedAt', a.signed_at,
    'cancelledAt', a.cancelled_at
  ),
  a.created_at,
  a.updated_at
FROM "student_attendances" a
JOIN "student_knowledge_bases" kb ON kb.student_id = a.student_id
JOIN "students" s ON s.id = a.student_id;
