import { HttpStatus, Injectable } from '@nestjs/common';
import { AttendanceStatus, Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { AppError } from '../../common/errors/app-error';
import { PrismaService } from '../../common/database/prisma.service';
import { KnowledgeBaseService } from '../knowledge-base/knowledge-base.service';
import { MonthlyAttendanceDto } from './dto/monthly-attendance.dto';

type AttendanceCell = AttendanceStatus | null;

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly knowledgeBaseService: KnowledgeBaseService,
  ) {}

  async monthly(query: MonthlyAttendanceDto) {
    const { start, end } = this.monthRange(query.month);
    const students = await this.prisma.student.findMany({
      where: { deletedAt: query.includeArchived ? { not: null } : null },
      orderBy: [{ className: 'asc' }, { fullName: 'asc' }],
      select: { id: true, fullName: true, studentNumber: true, className: true, deletedAt: true },
    });
    const records = await this.prisma.studentAttendance.findMany({
      where: {
        date: { gte: start, lt: end },
        studentId: { in: students.map((student) => student.id) },
      },
      select: { studentId: true, date: true, status: true },
    });

    const attendanceByStudent = new Map<string, Map<string, AttendanceCell>>();
    for (const record of records) {
      if (!attendanceByStudent.has(record.studentId)) attendanceByStudent.set(record.studentId, new Map());
      attendanceByStudent.get(record.studentId)?.set(this.dateKey(record.date), record.status);
    }

    const days = this.daysInMonth(query.month);
    return {
      month: query.month,
      days,
      students: students.map((student) => {
        const attendance = attendanceByStudent.get(student.id) ?? new Map<string, AttendanceCell>();
        const cells = Object.fromEntries(days.map((day) => [day.date, attendance.get(day.date) ?? null]));
        return {
          ...student,
          attendance: cells,
          signedCount: Object.values(cells).filter((status) => status === AttendanceStatus.signedIn).length,
        };
      }),
    };
  }

  async toggle(studentId: string, date: string): Promise<{
    studentId: string;
    date: Date;
    status: AttendanceStatus;
    signedAt: Date | null;
    cancelledAt: Date | null;
  }> {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
      select: { id: true },
    });
    if (!student) {
      throw new AppError(ErrorCode.StudentNotFound, 'Student was not found', HttpStatus.NOT_FOUND);
    }

    const dateValue = this.parseDate(date);
    const existing = await this.prisma.studentAttendance.findUnique({
      where: { studentId_date: { studentId, date: dateValue } },
    });
    const now = new Date();
    const nextStatus = existing?.status === AttendanceStatus.signedIn
      ? AttendanceStatus.cancelled
      : AttendanceStatus.signedIn;

    try {
      const attendance = await this.prisma.studentAttendance.upsert({
        where: { studentId_date: { studentId, date: dateValue } },
        create: {
          studentId,
          date: dateValue,
          status: nextStatus,
          signedAt: nextStatus === AttendanceStatus.signedIn ? now : null,
          cancelledAt: nextStatus === AttendanceStatus.cancelled ? now : null,
        },
        update: {
          status: nextStatus,
          signedAt: nextStatus === AttendanceStatus.signedIn ? existing?.signedAt ?? now : existing?.signedAt,
          cancelledAt: nextStatus === AttendanceStatus.cancelled ? now : null,
        },
        select: { studentId: true, date: true, status: true, signedAt: true, cancelledAt: true },
      });
      await this.knowledgeBaseService.addAttendanceRecord(studentId, attendance);
      return attendance;
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.toggle(studentId, date);
      }
      throw error;
    }
  }

  private monthRange(month: string) {
    const [year, monthNumber] = month.split('-').map(Number);
    const start = new Date(Date.UTC(year, monthNumber - 1, 1));
    const end = new Date(Date.UTC(year, monthNumber, 1));
    return { start, end };
  }

  private daysInMonth(month: string) {
    const [year, monthNumber] = month.split('-').map(Number);
    const total = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    return Array.from({ length: total }, (_, index) => {
      const date = new Date(Date.UTC(year, monthNumber - 1, index + 1));
      return {
        date: this.dateKey(date),
        day: index + 1,
        weekday: date.getUTCDay(),
      };
    });
  }

  private parseDate(date: string): Date {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || this.dateKey(parsed) !== date) {
      throw new AppError(ErrorCode.ValidationError, 'Invalid attendance date', HttpStatus.BAD_REQUEST);
    }
    return parsed;
  }

  private dateKey(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
