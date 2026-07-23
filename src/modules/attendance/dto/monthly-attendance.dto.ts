import { IsOptional, Matches } from 'class-validator';

export class MonthlyAttendanceDto {
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month!: string;

  @IsOptional()
  includeArchived?: boolean;
}
