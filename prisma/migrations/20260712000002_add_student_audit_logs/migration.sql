CREATE TYPE "AuditAction" AS ENUM ('create', 'update', 'archive', 'restore', 'revert');

CREATE TABLE "student_audit_logs" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "before_data" JSONB,
    "after_data" JSONB,
    "changed_fields" JSONB NOT NULL,
    "reverted_from_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "student_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "student_audit_logs_student_id_created_at_idx" ON "student_audit_logs"("student_id", "created_at");
CREATE INDEX "student_audit_logs_actor_id_created_at_idx" ON "student_audit_logs"("actor_id", "created_at");
CREATE INDEX "student_audit_logs_action_created_at_idx" ON "student_audit_logs"("action", "created_at");

ALTER TABLE "student_audit_logs" ADD CONSTRAINT "student_audit_logs_student_id_fkey"
  FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_audit_logs" ADD CONSTRAINT "student_audit_logs_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
