ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'editor';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'viewer';

UPDATE "users"
SET "email" = 'archived-' || "id" || '@invalid.local', "deleted_at" = CURRENT_TIMESTAMP
WHERE "email" = '301061948@qq.com' AND "email" <> 'manager@example.com';

UPDATE "users"
SET "deleted_at" = CURRENT_TIMESTAMP
WHERE "role" = 'admin' AND "email" <> 'manager@example.com' AND "deleted_at" IS NULL;

UPDATE "users"
SET
  "email" = '301061948@qq.com',
  "role" = 'admin',
  "deleted_at" = NULL
WHERE "email" = 'manager@example.com';

CREATE UNIQUE INDEX "users_single_active_admin_key"
  ON "users" ("role")
  WHERE "role" = 'admin' AND "deleted_at" IS NULL;
