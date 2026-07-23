import { KnowledgeBaseService } from '../src/modules/knowledge-base/knowledge-base.service';
import { Buffer } from 'node:buffer';

describe('KnowledgeBaseService', () => {
  let knowledgeBaseService: KnowledgeBaseService;
  let prisma: {
    studentKnowledgeBase: Record<string, jest.Mock>;
    studentStudyReport: Record<string, jest.Mock>;
    studentKnowledgeEntry: Record<string, jest.Mock>;
    student: Record<string, jest.Mock>;
  };

  beforeEach(() => {
    prisma = {
      studentKnowledgeBase: { upsert: jest.fn(), findUnique: jest.fn() },
      studentStudyReport: { create: jest.fn() },
      studentKnowledgeEntry: { upsert: jest.fn() },
      student: { findUnique: jest.fn() },
    };
    knowledgeBaseService = new KnowledgeBaseService(prisma as never, {
      syncProfile: jest.fn(),
      syncStudyReport: jest.fn(),
      syncAttendance: jest.fn(),
    } as never);
  });

  it('adds a text study report to the student knowledge base', async () => {
    prisma.studentKnowledgeBase.upsert.mockResolvedValue({ id: 'kb-1' });
    prisma.studentStudyReport.create.mockResolvedValue({
      id: 'report-1',
      reportDate: new Date('2026-07-03T00:00:00.000Z'),
      fileName: '学习报告.txt',
      mimeType: 'text/plain',
      fileSize: 12,
    });

    const result = await knowledgeBaseService.addStudyReport(
      { id: 'student-1', studentNumber: 'STU-1', fullName: '陈思远', status: 'active' } as never,
      { originalname: '学习报告.txt', mimetype: 'text/plain', size: 12, buffer: Buffer.from('今日完成阅读训练') },
    );

    expect(result).toMatchObject({ id: 'report-1' });
    expect(prisma.studentStudyReport.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          knowledgeBaseId: 'kb-1',
          fileName: '学习报告.txt',
          content: '今日完成阅读训练',
        }),
      }),
    );
    expect(prisma.studentKnowledgeEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { knowledgeBaseId_sourceKey: { knowledgeBaseId: 'kb-1', sourceKey: 'study-report:report-1' } },
      }),
    );
  });

  it('keeps attendance in the matching student knowledge base', async () => {
    const student = { id: 'student-1', studentNumber: 'STU-1', fullName: '陈思远', status: 'active' };
    prisma.student.findUnique.mockResolvedValue(student);
    prisma.studentKnowledgeBase.upsert.mockResolvedValue({ id: 'kb-1' });

    await knowledgeBaseService.addAttendanceRecord('student-1', {
      date: new Date('2026-07-03T00:00:00.000Z'),
      status: 'signedIn',
      signedAt: new Date('2026-07-03T09:00:00.000Z'),
      cancelledAt: null,
    });

    expect(prisma.studentKnowledgeEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { knowledgeBaseId_sourceKey: { knowledgeBaseId: 'kb-1', sourceKey: 'attendance:2026-07-03' } },
        create: expect.objectContaining({ source: 'attendance' }),
      }),
    );
  });

  it('rejects unsupported study report formats', async () => {
    await expect(
      knowledgeBaseService.addStudyReport(
        { id: 'student-1', studentNumber: 'STU-1', fullName: '陈思远', status: 'active' } as never,
        { originalname: '学习报告.pdf', mimetype: 'application/pdf', size: 12, buffer: Buffer.from('report') },
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(prisma.studentKnowledgeBase.upsert).not.toHaveBeenCalled();
  });
});
