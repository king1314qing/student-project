import { VisitStudentLevel } from '@prisma/client';
import { ArrayNotEmpty, IsArray, IsEnum, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateStudentVisitDto {
  @IsEnum(VisitStudentLevel)
  studentLevel!: VisitStudentLevel;

  @IsString()
  @MaxLength(100)
  studentName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  schoolName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  guardianPhone?: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  admissionGoals!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(160)
  targetSchoolName?: string;

  @IsObject()
  learningProfile!: Record<string, string | string[]>;
}
