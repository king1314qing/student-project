CREATE TABLE "student_knowledge_bases" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_knowledge_bases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "student_knowledge_bases_student_id_key" ON "student_knowledge_bases"("student_id");
CREATE INDEX "student_knowledge_bases_updated_at_idx" ON "student_knowledge_bases"("updated_at");

ALTER TABLE "student_knowledge_bases" ADD CONSTRAINT "student_knowledge_bases_student_id_fkey"
  FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "student_knowledge_bases" ("id", "student_id", "title", "content", "metadata", "created_at", "updated_at")
SELECT
  md5('student-knowledge-base:' || s.id),
  s.id,
  '学生档案 - ' || s.full_name || ' - ' || s.student_number,
  concat_ws(E'\n',
    '# 学生档案：' || s.full_name,
    '',
    '- 学号：' || s.student_number,
    '- 档案状态：' || s.status,
    '- 性别：' || coalesce(s.gender::text, '未填写'),
    '- 出生日期：' || coalesce(s.date_of_birth::text, '未填写'),
    '- 邮箱：' || coalesce(s.email, '未填写'),
    '- 电话：' || coalesce(s.phone, '未填写'),
    '- 地址：' || coalesce(s.address, '未填写'),
    '',
    '## 入学与学习信息',
    '- 入学日期：' || coalesce(s.enrollment_date::text, '未填写'),
    '- 就读项目：' || coalesce(s.program, '未填写'),
    '- 课时：' || coalesce(s.course_hours::text, '未填写'),
    '- 班级：' || coalesce(s.class_name, '未填写'),
    '- 学校：' || coalesce(s.school_name, '未填写'),
    '- 年级：' || coalesce(s.grade_level, '未填写'),
    '- 报名来源：' || coalesce(s.enrollment_source, '未填写'),
    '- 负责顾问：' || coalesce(s.advisor_name, '未填写'),
    '- 学习目标：' || coalesce(s.learning_goals, '未填写'),
    '',
    '## 监护人与紧急联系人',
    '- 监护人：' || coalesce(s.guardian_name, '未填写'),
    '- 监护人电话：' || coalesce(s.guardian_phone, '未填写'),
    '- 与学生关系：' || coalesce(s.guardian_relation, '未填写'),
    '- 紧急联系人：' || coalesce(s.emergency_name, '未填写'),
    '- 紧急联系人电话：' || coalesce(s.emergency_phone, '未填写'),
    '- 紧急联系人关系：' || coalesce(s.emergency_relation, '未填写'),
    '',
    '## 备注',
    coalesce(s.notes, '未填写')
  ),
  jsonb_build_object(
    'sourceType', 'student-profile',
    'studentId', s.id,
    'studentNumber', s.student_number,
    'fullName', s.full_name,
    'status', s.status,
    'email', s.email,
    'phone', s.phone,
    'className', s.class_name,
    'schoolName', s.school_name,
    'gradeLevel', s.grade_level
  ),
  s.created_at,
  s.updated_at
FROM "students" s;
