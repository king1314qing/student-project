import { Injectable } from '@nestjs/common';
import { Prisma, Student } from '@prisma/client';
import { PrismaService } from '../../common/database/prisma.service';

@Injectable()
export class StudentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.StudentCreateInput): Promise<Student> {
    return this.prisma.student.create({ data });
  }

  findById(id: string): Promise<Student | null> {
    return this.prisma.student.findFirst({ where: { id, deletedAt: null } });
  }

  findByIdIncludingArchived(id: string): Promise<Student | null> {
    return this.prisma.student.findUnique({ where: { id } });
  }

  findMany(where: Prisma.StudentWhereInput, skip: number, take: number): Promise<Student[]> {
    return this.prisma.student.findMany({
      where,
      skip,
      take,
      orderBy: [{ enrollmentDate: 'desc' }, { fullName: 'asc' }],
    });
  }

  count(where: Prisma.StudentWhereInput): Promise<number> {
    return this.prisma.student.count({ where });
  }

  update(id: string, data: Prisma.StudentUncheckedUpdateInput): Promise<Student> {
    return this.prisma.student.update({ where: { id }, data });
  }

  softDelete(id: string): Promise<Student> {
    return this.prisma.student.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  restore(id: string): Promise<Student> {
    return this.prisma.student.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  statusCounts() {
    return this.prisma.student.groupBy({
      by: ['status'],
      where: { deletedAt: null },
      _count: { _all: true },
    });
  }
}
