import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaClient, StudentStatus, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed in production');
  }

  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!';
  const username = process.env.SEED_ADMIN_USERNAME ?? 'Administrator';
  const managerEmail = (process.env.SEED_MANAGER_EMAIL ?? 'manager@example.com').trim().toLowerCase();
  const managerPassword = process.env.SEED_MANAGER_PASSWORD ?? 'ChangeMe123!';
  const managerUsername = process.env.SEED_MANAGER_USERNAME ?? 'Student Manager';
  const passwordHash = await bcrypt.hash(password, 12);
  const managerPasswordHash = await bcrypt.hash(managerPassword, 12);

  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, username, role: UserRole.admin, deletedAt: null },
    create: { email, passwordHash, username, role: UserRole.admin },
  });

  await prisma.user.upsert({
    where: { email: managerEmail },
    update: { passwordHash: managerPasswordHash, username: managerUsername, role: UserRole.manager, deletedAt: null },
    create: { email: managerEmail, passwordHash: managerPasswordHash, username: managerUsername, role: UserRole.manager },
  });

  const samples = [
    {
      studentNumber: 'STU-2026-100001',
      fullName: '陈思远',
      email: 'siyuan.chen@example.com',
      phone: '13800001001',
      guardianName: '陈女士',
      guardianPhone: '13800002001',
      guardianRelation: '母亲',
      enrollmentDate: new Date('2026-02-15'),
      program: '少儿英语',
      courseHours: 40,
      className: '2026 春季 A 班',
      schoolName: '桐乡市第六中学',
      gradeLevel: '初一',
      enrollmentSource: '线上咨询',
      advisorName: '张老师',
      learningGoals: '提升英语口语表达与阅读能力',
      status: StudentStatus.active,
    },
    {
      studentNumber: 'STU-2026-100002',
      fullName: '李安然',
      email: 'anran.li@example.com',
      guardianName: '李先生',
      guardianPhone: '13800002002',
      guardianRelation: '父亲',
      enrollmentDate: new Date('2026-03-01'),
      program: '创意编程',
      courseHours: 30,
      className: '2026 春季 B 班',
      schoolName: '现代实验学校',
      gradeLevel: '六年级',
      enrollmentSource: '朋友推荐',
      advisorName: '李老师',
      learningGoals: '建立编程思维，完成入门项目',
      status: StudentStatus.prospective,
    },
    {
      studentNumber: 'STU-2025-100003',
      fullName: '王予航',
      phone: '13800001003',
      guardianName: '王女士',
      guardianPhone: '13800002003',
      guardianRelation: '母亲',
      enrollmentDate: new Date('2025-09-01'),
      program: '数学思维',
      courseHours: 60,
      className: '2025 秋季 A 班',
      schoolName: '桐乡市高级中学（桐高）',
      gradeLevel: '初三',
      enrollmentSource: '到店咨询',
      advisorName: '王老师',
      learningGoals: '巩固基础并准备升学考试',
      status: StudentStatus.graduated,
    },
  ];

  for (const student of samples) {
    await prisma.student.upsert({
      where: { studentNumber: student.studentNumber },
      update: student,
      create: student,
    });
  }

  console.log(`Seeded development administrator: ${email}`);
  console.log(`Seeded development manager: ${managerEmail}`);
  console.log(`Seeded ${samples.length} sample student records`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
