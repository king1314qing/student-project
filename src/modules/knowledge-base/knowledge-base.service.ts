import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, Student } from '@prisma/client';
import { Buffer } from 'node:buffer';
import { extname, basename } from 'path';
import { ErrorCode } from '../../common/constants/error-codes';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError } from '../../common/errors/app-error';
import { ObsidianSyncService } from './obsidian-sync.service';

const genderLabel: Record<string, string> = {
  male: '男',
  female: '女',
  undisclosed: '未透露',
};

const statusLabel: Record<string, string> = {
  active: '在读',
  prospective: '意向报名',
  graduated: '已结业',
  withdrawn: '已退学',
};

type StudentKnowledgeMetadata = Record<string, string | number | null> & {
  sourceType: 'student-profile';
  studentId: string;
  studentNumber: string;
  fullName: string;
};

type KnowledgeEntryMetadata = Record<string, Prisma.InputJsonValue | null>;

type AttendanceKnowledgeRecord = {
  date: Date;
  status: 'signedIn' | 'cancelled';
  signedAt: Date | null;
  cancelledAt: Date | null;
};

export interface UploadedStudyReport {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class KnowledgeBaseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly obsidianSyncService: ObsidianSyncService,
  ) {}

  async syncStudentProfile(student: Student) {
    const document = this.buildDocument(student);
    const knowledgeBase = await this.prisma.studentKnowledgeBase.upsert({
      where: { studentId: student.id },
      create: {
        studentId: student.id,
        title: document.title,
        content: document.content,
        metadata: document.metadata,
      },
      update: {
        title: document.title,
        content: document.content,
        metadata: document.metadata,
      },
    });
    await this.upsertEntry(
      knowledgeBase.id,
      'profile',
      'student-profile',
      `${student.fullName} · 学生档案`,
      document.content,
      document.metadata as KnowledgeEntryMetadata,
    );
    await this.obsidianSyncService.syncProfile(student, document.content);
    return knowledgeBase;
  }

  findByStudentId(studentId: string) {
    return this.prisma.studentKnowledgeBase.findUnique({
      where: { studentId },
      include: {
        studyReports: { orderBy: [{ reportDate: 'desc' }, { createdAt: 'desc' }] },
        entries: { orderBy: [{ updatedAt: 'desc' }] },
      },
    });
  }

  async addStudyReport(student: Student, file: UploadedStudyReport) {
    const content = this.extractReportContent(file);
    const knowledgeBase = await this.syncStudentProfile(student);
    const report = await this.prisma.studentStudyReport.create({
      data: {
        knowledgeBaseId: knowledgeBase.id,
        reportDate: this.todayInShanghai(),
        fileName: basename(file.originalname),
        mimeType: file.mimetype || 'text/plain',
        fileSize: file.size,
        content,
      },
    });
    await this.upsertEntry(
      knowledgeBase.id,
      'studyReport',
      `study-report:${report.id}`,
      `${student.fullName} · 学习报告 · ${this.toDateKey(report.reportDate)}`,
      content,
      {
        studentId: student.id,
        studentNumber: student.studentNumber,
        fullName: student.fullName,
        reportId: report.id,
        reportDate: this.toDateKey(report.reportDate),
        fileName: report.fileName,
        mimeType: report.mimeType,
        fileSize: report.fileSize,
      },
    );
    await this.obsidianSyncService.syncStudyReport(student, report);
    return report;
  }

  async addAttendanceRecord(studentId: string, attendance: AttendanceKnowledgeRecord): Promise<void> {
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) return;

    const knowledgeBase = await this.syncStudentProfile(student);
    const date = this.toDateKey(attendance.date);
    const status = attendance.status === 'signedIn' ? '已签到' : '已取消签到';
    const attendanceContent = [`# ${student.fullName} 的签到记录`, '', `- 日期：${date}`, `- 状态：${status}`].join('\n');
    await this.upsertEntry(
      knowledgeBase.id,
      'attendance',
      `attendance:${date}`,
      `${student.fullName} · 签到 · ${date}`,
      attendanceContent,
      {
        studentId: student.id,
        studentNumber: student.studentNumber,
        fullName: student.fullName,
        attendanceDate: date,
        status: attendance.status,
        signedAt: attendance.signedAt?.toISOString() ?? null,
        cancelledAt: attendance.cancelledAt?.toISOString() ?? null,
      },
    );
    await this.obsidianSyncService.syncAttendance(student, date, attendanceContent);
  }

  private upsertEntry(
    knowledgeBaseId: string,
    source: 'profile' | 'studyReport' | 'attendance',
    sourceKey: string,
    title: string,
    content: string,
    metadata: KnowledgeEntryMetadata,
  ) {
    return this.prisma.studentKnowledgeEntry.upsert({
      where: { knowledgeBaseId_sourceKey: { knowledgeBaseId, sourceKey } },
      create: {
        knowledgeBaseId,
        source,
        sourceKey,
        title,
        content,
        metadata: metadata as Prisma.InputJsonValue,
      },
      update: {
        source,
        title,
        content,
        metadata: metadata as Prisma.InputJsonValue,
      },
    });
  }

  private extractReportContent(file: UploadedStudyReport): string {
    const extension = extname(file.originalname).toLowerCase();
    const supportedExtensions = new Set(['.txt', '.md', '.csv', '.json', '.log']);
    if (!supportedExtensions.has(extension)) {
      throw new AppError(
        ErrorCode.ValidationError,
        '学习报告仅支持 TXT、Markdown、CSV、JSON 或 LOG 文件',
        HttpStatus.BAD_REQUEST,
      );
    }
    const content = file.buffer.toString('utf8').trim();
    if (!content) throw new AppError(ErrorCode.ValidationError, '学习报告内容不能为空', HttpStatus.BAD_REQUEST);
    return content;
  }

  private todayInShanghai(): Date {
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return new Date(`${date}T00:00:00.000Z`);
  }

  private buildDocument(student: Student) {
    const metadata: StudentKnowledgeMetadata = {
      sourceType: 'student-profile',
      studentId: student.id,
      studentNumber: student.studentNumber,
      fullName: student.fullName,
      gender: student.gender,
      dateOfBirth: this.toIsoDate(student.dateOfBirth),
      email: student.email,
      phone: student.phone,
      address: student.address,
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      guardianRelation: student.guardianRelation,
      enrollmentDate: this.toIsoDate(student.enrollmentDate),
      program: student.program,
      courseHours: student.courseHours,
      className: student.className,
      schoolName: student.schoolName,
      gradeLevel: student.gradeLevel,
      enrollmentSource: student.enrollmentSource,
      advisorName: student.advisorName,
      followUpAt: this.toIsoDate(student.followUpAt),
      learningGoals: student.learningGoals,
      emergencyName: student.emergencyName,
      emergencyPhone: student.emergencyPhone,
      emergencyRelation: student.emergencyRelation,
      status: student.status,
      notes: student.notes,
      deletedAt: this.toIsoDate(student.deletedAt),
    };

    return {
      title: `学生档案 - ${student.fullName} - ${student.studentNumber}`,
      content: this.buildContent(metadata),
      metadata: metadata as Prisma.InputJsonValue,
    };
  }

  private buildContent(metadata: StudentKnowledgeMetadata): string {
    const value = (key: keyof StudentKnowledgeMetadata, label: string) =>
      `- ${label}：${this.displayValue(metadata[key])}`;

    return [
      `# 学生档案：${metadata.fullName}`,
      '',
      value('studentNumber', '学号'),
      value('status', '档案状态'),
      value('gender', '性别'),
      value('dateOfBirth', '出生日期'),
      value('email', '邮箱'),
      value('phone', '电话'),
      value('address', '地址'),
      '',
      '## 入学与学习信息',
      value('enrollmentDate', '入学日期'),
      value('program', '就读项目'),
      value('courseHours', '课时'),
      value('className', '班级'),
      value('schoolName', '学校'),
      value('gradeLevel', '年级'),
      value('enrollmentSource', '报名来源'),
      value('advisorName', '负责顾问'),
      value('followUpAt', '下次跟进日期'),
      value('learningGoals', '学习目标'),
      '',
      '## 监护人与紧急联系人',
      value('guardianName', '监护人'),
      value('guardianPhone', '监护人电话'),
      value('guardianRelation', '与学生关系'),
      value('emergencyName', '紧急联系人'),
      value('emergencyPhone', '紧急联系人电话'),
      value('emergencyRelation', '紧急联系人关系'),
      '',
      '## 备注',
      this.displayValue(metadata.notes),
    ].join('\n');
  }

  private displayValue(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') return '未填写';
    if (typeof value === 'number') return String(value);
    if (value in statusLabel) return statusLabel[value];
    if (value in genderLabel) return genderLabel[value];
    return value;
  }

  private toIsoDate(value: Date | null): string | null {
    return value ? value.toISOString() : null;
  }

  private toDateKey(value: Date): string {
    return value.toISOString().slice(0, 10);
  }
}
