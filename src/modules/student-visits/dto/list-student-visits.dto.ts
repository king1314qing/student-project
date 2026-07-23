import { VisitStudentLevel } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class ListStudentVisitsDto {
  @IsOptional()
  @IsEnum(VisitStudentLevel)
  studentLevel?: VisitStudentLevel;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
