import { Prisma, StudentStatus } from '@prisma/client';
import { ErrorCode } from '../src/common/constants/error-codes';
import { StudentsService } from '../src/modules/students/students.service';

describe('StudentsService', () => {
  let studentsService: StudentsService;
  let repository: Record<string, jest.Mock>;
  let auditService: { recordStudentChange: jest.Mock };
  let knowledgeBaseService: { syncStudentProfile: jest.Mock; findByStudentId: jest.Mock };

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      findById: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
      statusCounts: jest.fn(),
    };
    auditService = { recordStudentChange: jest.fn().mockResolvedValue(undefined) };
    knowledgeBaseService = {
      syncStudentProfile: jest.fn().mockResolvedValue(undefined),
      findByStudentId: jest.fn(),
    };
    studentsService = new StudentsService(repository as never, auditService as never, knowledgeBaseService as never);
  });

  it('creates a student with an allocated student number and normalized email', async () => {
    repository.create.mockImplementation(async (data) => ({ id: 'student-1', ...data }));

    const created = await studentsService.create({
      fullName: ' 陈思远 ',
      email: ' SIYUAN.CHEN@EXAMPLE.COM ',
      className: ' 春季 A 班 ',
    }, 'actor-1');

    expect(created.studentNumber).toMatch(/^STU-\d{4}-\d{6}$/);
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: '陈思远',
        email: 'siyuan.chen@example.com',
        className: '春季 A 班',
      }),
    );
    expect(knowledgeBaseService.syncStudentProfile).toHaveBeenCalledWith(expect.objectContaining({ id: 'student-1' }));
  });

  it('rejects duplicate student email', async () => {
    repository.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.19.3',
        meta: { target: ['email'] },
      }),
    );

    await expect(
      studentsService.create({ fullName: '陈思远', email: 'siyuan.chen@example.com' }, 'actor-1'),
    ).rejects.toMatchObject({ code: ErrorCode.StudentEmailAlreadyExists });
  });

  it('returns paginated search results', async () => {
    repository.findMany.mockResolvedValue([{ id: 'student-1', fullName: '陈思远' }]);
    repository.count.mockResolvedValue(21);

    const result = await studentsService.list({ page: 2, pageSize: 10, search: '陈' });

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ deletedAt: null, OR: expect.any(Array) }),
      10,
      10,
    );
    expect(result.pagination).toEqual({ page: 2, pageSize: 10, total: 21, totalPages: 3 });
  });

  it('summarizes student status counts for the dashboard', async () => {
    repository.statusCounts.mockResolvedValue([
      { status: StudentStatus.active, _count: { _all: 8 } },
      { status: StudentStatus.prospective, _count: { _all: 2 } },
    ]);

    await expect(studentsService.dashboard()).resolves.toEqual({
      total: 10,
      byStatus: { active: 8, prospective: 2, graduated: 0, withdrawn: 0 },
    });
  });

  it('returns a not-found error for a missing student', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(studentsService.findOne('missing')).rejects.toMatchObject({
      code: ErrorCode.StudentNotFound,
    });
  });
});
