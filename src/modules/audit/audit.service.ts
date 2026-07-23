import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditAction, Prisma, Student } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError } from '../../common/errors/app-error';
import { ListAuditLogsDto } from './dto/list-audit-logs.dto';
import { KnowledgeBaseService } from '../knowledge-base/knowledge-base.service';

type SnapshotValue = string | number | null;
export type StudentSnapshot = Record<string, SnapshotValue>;

const AUDITABLE_FIELDS = [
  'studentNumber',
  'fullName',
  'gender',
  'dateOfBirth',
  'email',
  'phone',
  'address',
  'guardianName',
  'guardianPhone',
  'guardianRelation',
  'enrollmentDate',
  'program',
  'courseHours',
  'className',
  'schoolName',
  'gradeLevel',
  'enrollmentSource',
  'advisorName',
  'followUpAt',
  'learningGoals',
  'emergencyName',
  'emergencyPhone',
  'emergencyRelation',
  'status',
  'notes',
  'deletedAt',
] as const;

@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly knowledgeBaseService: KnowledgeBaseService,
  ) {}

  async recordStudentChange(
    studentId: string,
    actorId: string,
    action: AuditAction,
    before: Student | null,
    after: Student | null,
    revertedFromId?: string,
  ): Promise<void> {
    await this.createAuditLog(
      this.prisma,
      studentId,
      actorId,
      action,
      before ? snapshotStudent(before) : null,
      after ? snapshotStudent(after) : null,
      revertedFromId,
    );
  }

  async listStudentChanges(query: ListAuditLogsDto) {
    const where: Prisma.StudentAuditLogWhereInput = query.studentId
      ? { studentId: query.studentId }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.studentAuditLog.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          action: true,
          changedFields: true,
          revertedFromId: true,
          createdAt: true,
          actor: { select: { id: true, email: true, username: true, role: true } },
          student: { select: { id: true, studentNumber: true, fullName: true } },
        },
      }),
      this.prisma.studentAuditLog.count({ where }),
    ]);
    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  }

  async revertStudentChange(logId: string, actorId: string) {
    const log = await this.prisma.studentAuditLog.findUnique({ where: { id: logId } });
    if (!log) {
      throw new AppError(ErrorCode.AuditLogNotFound, 'Audit log was not found', HttpStatus.NOT_FOUND);
    }

    const current = await this.prisma.student.findUnique({ where: { id: log.studentId } });
    if (!current || !log.beforeData) {
      throw new AppError(
        ErrorCode.AuditRevertUnavailable,
        'This audit entry cannot be reverted',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const before = snapshotStudent(current);
      const after = await transaction.student.update({
        where: { id: current.id },
        data: snapshotToUpdateData(log.beforeData as StudentSnapshot),
      });
      const auditLog = await this.createAuditLog(
        transaction,
        current.id,
        actorId,
        AuditAction.revert,
        before,
        snapshotStudent(after),
        log.id,
      );
      await this.knowledgeBaseService.syncStudentProfile(after);
      return { student: after, auditLogId: auditLog.id };
    });
  }

  private createAuditLog(
    client: Prisma.TransactionClient | PrismaService,
    studentId: string,
    actorId: string,
    action: AuditAction,
    before: StudentSnapshot | null,
    after: StudentSnapshot | null,
    revertedFromId?: string,
  ) {
    return client.studentAuditLog.create({
      data: {
        student: { connect: { id: studentId } },
        actor: { connect: { id: actorId } },
        action,
        beforeData: before ?? Prisma.JsonNull,
        afterData: after ?? Prisma.JsonNull,
        changedFields: diffSnapshots(before, after),
        revertedFromId,
      },
    });
  }
}

export function snapshotStudent(student: Student): StudentSnapshot {
  const snapshot: StudentSnapshot = {};
  for (const field of AUDITABLE_FIELDS) {
    const value = student[field];
    snapshot[field] = value instanceof Date ? value.toISOString() : (value as SnapshotValue);
  }
  return snapshot;
}

export function diffSnapshots(
  before: StudentSnapshot | null,
  after: StudentSnapshot | null,
): Record<string, { before: SnapshotValue; after: SnapshotValue }> {
  const result: Record<string, { before: SnapshotValue; after: SnapshotValue }> = {};
  for (const field of AUDITABLE_FIELDS) {
    const beforeValue = before?.[field] ?? null;
    const afterValue = after?.[field] ?? null;
    if (beforeValue !== afterValue) result[field] = { before: beforeValue, after: afterValue };
  }
  return result;
}

function snapshotToUpdateData(snapshot: StudentSnapshot): Prisma.StudentUncheckedUpdateInput {
  return {
    fullName: String(snapshot.fullName ?? ''),
    gender: snapshot.gender as Prisma.StudentUncheckedUpdateInput['gender'],
    dateOfBirth: parseDate(snapshot.dateOfBirth),
    email: nullableString(snapshot.email),
    phone: nullableString(snapshot.phone),
    address: nullableString(snapshot.address),
    guardianName: nullableString(snapshot.guardianName),
    guardianPhone: nullableString(snapshot.guardianPhone),
    guardianRelation: nullableString(snapshot.guardianRelation),
    enrollmentDate: new Date(String(snapshot.enrollmentDate)),
    program: nullableString(snapshot.program),
    courseHours: snapshot.courseHours as number | null,
    className: nullableString(snapshot.className),
    schoolName: nullableString(snapshot.schoolName),
    gradeLevel: nullableString(snapshot.gradeLevel),
    enrollmentSource: nullableString(snapshot.enrollmentSource),
    advisorName: nullableString(snapshot.advisorName),
    followUpAt: parseDate(snapshot.followUpAt),
    learningGoals: nullableString(snapshot.learningGoals),
    emergencyName: nullableString(snapshot.emergencyName),
    emergencyPhone: nullableString(snapshot.emergencyPhone),
    emergencyRelation: nullableString(snapshot.emergencyRelation),
    status: snapshot.status as Prisma.StudentUncheckedUpdateInput['status'],
    notes: nullableString(snapshot.notes),
    deletedAt: parseDate(snapshot.deletedAt),
  };
}

function nullableString(value: SnapshotValue | undefined): string | null {
  return value === null || value === undefined ? null : String(value);
}

function parseDate(value: SnapshotValue | undefined): Date | null {
  return value === null || value === undefined ? null : new Date(String(value));
}
