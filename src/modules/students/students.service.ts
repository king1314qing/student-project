import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, Student, StudentStatus } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../audit/audit.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { ListStudentsDto } from './dto/list-students.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { StudentsRepository } from './students.repository';
import { KnowledgeBaseService } from '../knowledge-base/knowledge-base.service';
import { UploadedStudyReport } from '../knowledge-base/knowledge-base.service';

@Injectable()
export class StudentsService {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    private readonly auditService: AuditService,
    private readonly knowledgeBaseService: KnowledgeBaseService,
  ) {}

  async create(dto: CreateStudentDto, actorId: string): Promise<Student> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const created = await this.studentsRepository.create({
          ...this.toData(dto),
          studentNumber: this.generateStudentNumber(),
        } as Prisma.StudentCreateInput);
        await this.knowledgeBaseService.syncStudentProfile(created);
        await this.auditService.recordStudentChange(created.id, actorId, 'create', null, created);
        return created;
      } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const target = String(error.meta?.target ?? '');
          if (target.includes('email')) {
            throw new AppError(
              ErrorCode.StudentEmailAlreadyExists,
              'A student with this email already exists',
              HttpStatus.CONFLICT,
            );
          }
          continue;
        }
        throw error;
      }
    }
    throw new AppError(ErrorCode.InternalServerError, 'Could not allocate student number', 500);
  }

  async list(query: ListStudentsDto) {
    const where = this.buildWhere(query);
    const [items, total] = await Promise.all([
      this.studentsRepository.findMany(where, (query.page - 1) * query.pageSize, query.pageSize),
      this.studentsRepository.count(where),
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

  async findOne(id: string): Promise<Student> {
    const student = await this.studentsRepository.findById(id);
    if (!student) {
      throw new AppError(ErrorCode.StudentNotFound, 'Student was not found', HttpStatus.NOT_FOUND);
    }
    return student;
  }

  async update(id: string, dto: UpdateStudentDto, actorId: string): Promise<Student> {
    const before = await this.findOne(id);
    try {
      const updated = await this.studentsRepository.update(id, this.toData(dto));
      await this.knowledgeBaseService.syncStudentProfile(updated);
      await this.auditService.recordStudentChange(id, actorId, 'update', before, updated);
      return updated;
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError(
          ErrorCode.StudentEmailAlreadyExists,
          'A student with this email already exists',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  async remove(id: string, actorId: string): Promise<void> {
    const before = await this.findOne(id);
    const archived = await this.studentsRepository.softDelete(id);
    await this.knowledgeBaseService.syncStudentProfile(archived);
    await this.auditService.recordStudentChange(id, actorId, 'archive', before, archived);
  }

  async restore(id: string, actorId: string): Promise<Student> {
    const student = await this.studentsRepository.findByIdIncludingArchived(id);
    if (!student) {
      throw new AppError(ErrorCode.StudentNotFound, 'Student was not found', HttpStatus.NOT_FOUND);
    }
    if (!student.deletedAt) return student;
    const restored = await this.studentsRepository.restore(id);
    await this.knowledgeBaseService.syncStudentProfile(restored);
    await this.auditService.recordStudentChange(id, actorId, 'restore', student, restored);
    return restored;
  }

  async knowledgeBase(id: string) {
    const student = await this.findOne(id);
    const document = await this.knowledgeBaseService.findByStudentId(id);
    return document ?? this.knowledgeBaseService.syncStudentProfile(student);
  }

  uploadStudyReport(id: string, file: UploadedStudyReport) {
    return this.findOne(id).then((student) => this.knowledgeBaseService.addStudyReport(student, file));
  }

  async dashboard() {
    const counts = await this.studentsRepository.statusCounts();
    const byStatus = Object.values(StudentStatus).reduce(
      (summary, status) => ({ ...summary, [status]: 0 }),
      {} as Record<StudentStatus, number>,
    );
    for (const record of counts) byStatus[record.status] = record._count._all;
    return {
      total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
      byStatus,
    };
  }

  private buildWhere(query: ListStudentsDto): Prisma.StudentWhereInput {
    const search = query.search?.trim();
    return {
      deletedAt: query.includeArchived ? { not: null } : null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.className ? { className: { equals: query.className.trim(), mode: 'insensitive' } } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { studentNumber: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  private toData(dto: Partial<CreateStudentDto>): Prisma.StudentUncheckedUpdateInput {
    return {
      ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
      ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
      ...(dto.dateOfBirth !== undefined ? { dateOfBirth: new Date(dto.dateOfBirth) } : {}),
      ...(dto.email !== undefined ? { email: this.normalizeEmail(dto.email) } : {}),
      ...(dto.phone !== undefined ? { phone: this.trimOptional(dto.phone) } : {}),
      ...(dto.address !== undefined ? { address: this.trimOptional(dto.address) } : {}),
      ...(dto.guardianName !== undefined ? { guardianName: this.trimOptional(dto.guardianName) } : {}),
      ...(dto.guardianPhone !== undefined ? { guardianPhone: this.trimOptional(dto.guardianPhone) } : {}),
      ...(dto.guardianRelation !== undefined
        ? { guardianRelation: this.trimOptional(dto.guardianRelation) }
        : {}),
      ...(dto.enrollmentDate !== undefined ? { enrollmentDate: new Date(dto.enrollmentDate) } : {}),
      ...(dto.program !== undefined ? { program: this.trimOptional(dto.program) } : {}),
      ...(dto.courseHours !== undefined ? { courseHours: dto.courseHours } : {}),
      ...(dto.className !== undefined ? { className: this.trimOptional(dto.className) } : {}),
      ...(dto.schoolName !== undefined ? { schoolName: this.trimOptional(dto.schoolName) } : {}),
      ...(dto.gradeLevel !== undefined ? { gradeLevel: this.trimOptional(dto.gradeLevel) } : {}),
      ...(dto.enrollmentSource !== undefined
        ? { enrollmentSource: this.trimOptional(dto.enrollmentSource) }
        : {}),
      ...(dto.advisorName !== undefined ? { advisorName: this.trimOptional(dto.advisorName) } : {}),
      ...(dto.followUpAt !== undefined ? { followUpAt: new Date(dto.followUpAt) } : {}),
      ...(dto.learningGoals !== undefined ? { learningGoals: this.trimOptional(dto.learningGoals) } : {}),
      ...(dto.emergencyName !== undefined ? { emergencyName: this.trimOptional(dto.emergencyName) } : {}),
      ...(dto.emergencyPhone !== undefined ? { emergencyPhone: this.trimOptional(dto.emergencyPhone) } : {}),
      ...(dto.emergencyRelation !== undefined
        ? { emergencyRelation: this.trimOptional(dto.emergencyRelation) }
        : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.notes !== undefined ? { notes: this.trimOptional(dto.notes) } : {}),
    };
  }

  private trimOptional(value: string): string | null {
    const normalized = value.trim();
    return normalized || null;
  }

  private normalizeEmail(value: string): string | null {
    const normalized = value.trim();
    return normalized ? normalized.toLowerCase() : null;
  }

  private generateStudentNumber(): string {
    const year = new Date().getFullYear();
    const randomPart = Math.floor(100000 + Math.random() * 900000);
    return `STU-${year}-${randomPart}`;
  }
}
