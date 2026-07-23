import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/database/prisma.service';
import { CreateStudentVisitDto } from './dto/create-student-visit.dto';
import { ListStudentVisitsDto } from './dto/list-student-visits.dto';

@Injectable()
export class StudentVisitsService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateStudentVisitDto) {
    return this.prisma.studentVisitRegistration.create({
      data: {
        studentLevel: dto.studentLevel,
        studentName: dto.studentName.trim(),
        schoolName: this.optionalValue(dto.schoolName),
        guardianPhone: this.optionalValue(dto.guardianPhone),
        admissionGoals: dto.admissionGoals,
        targetSchoolName: this.optionalValue(dto.targetSchoolName),
        learningProfile: dto.learningProfile as Prisma.InputJsonValue,
      },
    });
  }

  list(query: ListStudentVisitsDto) {
    const search = query.search?.trim();
    const where: Prisma.StudentVisitRegistrationWhereInput = {
      ...(query.studentLevel ? { studentLevel: query.studentLevel } : {}),
      ...(search
        ? {
            OR: [
              { studentName: { contains: search, mode: 'insensitive' } },
              { schoolName: { contains: search, mode: 'insensitive' } },
              { guardianPhone: { contains: search, mode: 'insensitive' } },
              { targetSchoolName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.prisma.studentVisitRegistration.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  private optionalValue(value?: string): string | null {
    const normalized = value?.trim();
    return normalized || null;
  }
}
