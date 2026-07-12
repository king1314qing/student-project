# 学生信息管理系统

一套可擴展的學生信息管理後端基礎工程，當前包含安全的用戶認證、JWT Access/Refresh Token、PostgreSQL migration、統一錯誤格式與自動化測試。前端管理端可在此 API 基礎上獨立演進。

## 技術棧

- Node.js 20+、TypeScript strict mode、NestJS 10
- PostgreSQL 16、Prisma 6 migration/ORM
- JWT Access Token（15 分鐘）+ Refresh Token rotation（7 天）
- bcrypt 密碼 hash、Helmet、CORS、Throttler rate limiting
- npm、Jest/ts-jest、ESLint、Prettier、Docker Compose

## 目錄結構

```text
src/
  config/                  環境變數與配置
  common/                  Prisma、錯誤、guard、middleware、interceptor
  modules/
    auth/                  註冊、登入、登出、刷新、JWT strategy
    users/                 用戶 repository/service/public DTO
tests/                     認證 service/controller 測試
prisma/
  schema.prisma            ORM schema
  migrations/              版本化 SQL migration
  seed.ts                  開發環境 seed
docker-compose.yml         PostgreSQL
```

## 快速開始

要求：Node.js 20+、npm、Docker Desktop。

```bash
npm install
copy .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

API 默認運行於 `http://localhost:3000`。`npm run db:seed` 只適合開發環境，預設建立：

- Email：`admin@example.com`
- Password：`ChangeMe123!`
- 教务管理员：`manager@example.com` / `ChangeMe123!`

可在 `.env` 中使用 `SEED_ADMIN_*` 和 `SEED_MANAGER_*` 變數修改，請勿在生產環境使用預設密碼。

## Docker 啟動方式

Docker Compose 目前提供 PostgreSQL 依賴，應用服務使用本機 Node 啟動，便於 hot reload：

```bash
docker compose up -d postgres
npm run dev
```

## 環境變數

| 變數 | 說明 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 連接字串 |
| `JWT_ACCESS_SECRET` | Access JWT secret，至少 32 字元 |
| `JWT_REFRESH_SECRET` | Refresh JWT secret，必須與 Access secret 不同 |
| `JWT_ACCESS_EXPIRES_IN` | Access token TTL，預設 `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL，預設 `7d` |
| `PORT` | API port，預設 `3000` |
| `NODE_ENV` | `development`、`test` 或 `production` |
| `CORS_ORIGIN` | 逗號分隔的允許來源 |
| `AUDIT_MANAGER_EMAIL` | 唯一可以查看和还原学生变更记录的教务管理员邮箱，默认 `manager@example.com` |
| `POSTGRES_*` | Docker Compose PostgreSQL 設定 |
| `SEED_ADMIN_*` | 僅開發 seed 使用的管理員資料 |
| `SEED_MANAGER_*` | 僅開發 seed 使用的教務管理員資料 |

不要提交 `.env`，不要在 log 或 API response 中輸出 secret、password hash 或 token hash。

## Database migration

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:reset
npm run db:studio
```

生產環境建議使用 `npx prisma migrate deploy`，而不是 reset 或 runtime schema sync。

## 測試與品質

```bash
npm test
npm run test:watch
npm run test:cov
npm run lint
npm run format
npm run build
```

測試使用 mock repository/Prisma 覆蓋註冊、重複 email、登入、錯誤密碼、refresh rotation、logout 失效與 `/auth/me` guard 行為，不需要啟動資料庫。

## API endpoint

所有成功 response 統一為 `{ "success": true, "data": ..., "message": "OK" }`；錯誤統一為 `{ "success": false, "error": { "code": ..., "message": ... } }`。

| Method | Path | 說明 | Auth |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | 註冊用戶 | 否，受 rate limit 保護 |
| `POST` | `/auth/login` | 登入並取得 token pair | 否，受 rate limit 保護 |
| `POST` | `/auth/refresh` | rotation refresh token | 否，需 body token |
| `POST` | `/auth/logout` | revoke refresh token 或當前用戶 sessions | 可傳 refresh token 或 Bearer token |
| `GET` | `/auth/me` | 當前用戶資料 | `Authorization: Bearer <accessToken>` |

登入請求：

```json
{
  "email": "user@example.com",
  "password": "strongPassword123"
}
```

刷新請求：

```json
{ "refreshToken": "<refresh-token>" }
```

錯誤 code 包含 `AUTH_INVALID_CREDENTIALS`、`AUTH_TOKEN_EXPIRED`、`AUTH_TOKEN_INVALID`、`AUTH_REFRESH_TOKEN_REVOKED`、`USER_EMAIL_ALREADY_EXISTS`、`VALIDATION_ERROR`、`INTERNAL_SERVER_ERROR`。

## 常見問題

### 啟動時提示配置缺失

確認已複製 `.env.example` 為 `.env`，並將兩個 JWT secret 改成至少 32 字元的隨機值。

### PostgreSQL 連不上

確認 `docker compose ps` 顯示 postgres healthy，且 `.env` 的 `DATABASE_URL` 與 `POSTGRES_*` 一致。若 5432 被佔用，可修改 `POSTGRES_PORT`，同時更新 `DATABASE_URL` 的 port。

### migration 已存在但 schema 不一致

開發環境可執行 `npm run db:reset`；該指令會刪除資料，生產環境不要使用。

## Git 工作流

每個可獨立驗證的階段使用一個語義化 commit，例如：

```text
chore: initialize project scaffold
chore: configure database and migrations
feat: add user authentication
test: add authentication tests
docs: add project setup instructions
```

建議先從 feature branch 開發，完成 `npm run lint && npm test && npm run build` 後再合併。

## 後續擴展

- Email verification、forgot password
- OAuth login
- 細粒度 RBAC/permission system
- Audit logs
- Admin dashboard 與學生/班級/課程模組
- Multi-tenant support
- OpenAPI/Swagger、CI/CD、containerized API deployment

### 无 Docker 的本地启动

Windows 环境已安装 PostgreSQL 时，可运行 `npm run dev:local` 或双击 `scripts/start-local.cmd`。它会建立 Git 忽略的独立开发数据库、执行 migration/seed，并在当前终端运行 API；保持该终端窗口打开后，访问 `http://localhost:3000`。

## 学生信息登记初稿

服务启动后直接访问 `http://localhost:3000`，即可使用内置的学生档案工作台。开发环境执行 `npm run db:seed` 后，可使用以下账号登录：

- 管理员：`admin@example.com` / `ChangeMe123!`
- 教务管理员：`manager@example.com` / `ChangeMe123!`

初稿已提供：

- 工作台统计：学生总数、在读、意向报名、已结业
- 学生档案的新增、检索、筛选、编辑与软删除归档
- 字段包括姓名、联系方式、监护人、入学时间、课程项目、班级、状态与备注
- 自动生成格式为 `STU-YYYY-XXXXXX` 的学号
- 管理员和教务管理员可写入或归档；已登录成员可读取档案
- 仅 `manager@example.com` 可在“变更记录”中查看学生新增、修改、归档、恢复和回滚记录，并还原指定的一次修改

学生 API（均需 Bearer Access Token）：

| Method | Path | 说明 | 权限 |
| --- | --- | --- | --- |
| `GET` | `/students/dashboard` | 学生状态汇总 | 已登录 |
| `GET` | `/students?search=&status=&page=&pageSize=` | 列表、搜索与分页 | 已登录 |
| `GET` | `/students/:id` | 学生详情 | 已登录 |
| `POST` | `/students` | 新建学生档案 | 管理员 |
| `PATCH` | `/students/:id` | 更新学生档案 | 管理员 |
| `DELETE` | `/students/:id` | 软删除/归档 | 管理员 |

变更记录 API（仅 `manager@example.com`）：

| Method | Path | 说明 |
| --- | --- | --- |
| `GET` | `/audit-logs/students?page=&pageSize=&studentId=` | 查看学生变更记录 |
| `POST` | `/audit-logs/:id/revert` | 还原指定变更并生成新的回滚记录 |
