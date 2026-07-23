import { AttendanceStatus } from '@prisma/client';
import { AttendanceService } from '../src/modules/attendance/attendance.service';

describe('AttendanceService', () => {
  let attendanceService: AttendanceService;
  let prisma: {
    student: Record<string, jest.Mock>;
    studentAttendance: Record<string, jest.Mock>;
  };
  let knowledgeBaseService: { addAttendanceRecord: jest.Mock };

  beforeEach(() => {
    prisma = {
      student: { findMany: jest.fn(), findFirst: jest.fn() },
      studentAttendance: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn() },
    };
    knowledgeBaseService = { addAttendanceRecord: jest.fn() };
    attendanceService = new AttendanceService(prisma as never, knowledgeBaseService as never);
  });

  it('returns one attendance cell for every student and day in the month', async () => {
    prisma.student.findMany.mockResolvedValue([
      { id: 'student-1', fullName: '陈思远', studentNumber: 'STU-1', className: 'A 班', deletedAt: null },
    ]);
    prisma.studentAttendance.findMany.mockResolvedValue([
      { studentId: 'student-1', date: new Date('2026-07-03T00:00:00.000Z'), status: AttendanceStatus.signedIn },
      { studentId: 'student-1', date: new Date('2026-07-04T00:00:00.000Z'), status: AttendanceStatus.cancelled },
    ]);

    const result = await attendanceService.monthly({ month: '2026-07' });

    expect(result.days).toHaveLength(31);
    expect(result.students[0].attendance['2026-07-03']).toBe(AttendanceStatus.signedIn);
    expect(result.students[0].attendance['2026-07-04']).toBe(AttendanceStatus.cancelled);
    expect(result.students[0].attendance['2026-07-05']).toBeNull();
  });

  it('changes a signed-in record to cancelled on the next click', async () => {
    prisma.student.findFirst.mockResolvedValue({ id: 'student-1' });
    prisma.studentAttendance.findUnique.mockResolvedValue({
      status: AttendanceStatus.signedIn,
      signedAt: new Date('2026-07-03T09:00:00.000Z'),
    });
    prisma.studentAttendance.upsert.mockResolvedValue({
      studentId: 'student-1',
      date: new Date('2026-07-03T00:00:00.000Z'),
      status: AttendanceStatus.cancelled,
      signedAt: new Date('2026-07-03T09:00:00.000Z'),
      cancelledAt: new Date('2026-07-03T10:00:00.000Z'),
    });

    const result = await attendanceService.toggle('student-1', '2026-07-03');

    expect(result.status).toBe(AttendanceStatus.cancelled);
    expect(prisma.studentAttendance.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ status: AttendanceStatus.cancelled }),
      }),
    );
    expect(knowledgeBaseService.addAttendanceRecord).toHaveBeenCalledWith(
      'student-1',
      expect.objectContaining({ status: AttendanceStatus.cancelled }),
    );
  });
});
