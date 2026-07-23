import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AttendanceService } from './attendance.service';
import { MonthlyAttendanceDto } from './dto/monthly-attendance.dto';
import { ToggleAttendanceDto } from './dto/toggle-attendance.dto';

@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('monthly')
  monthly(@Query() query: MonthlyAttendanceDto) {
    return this.attendanceService.monthly(query);
  }

  @Post(':studentId/toggle')
  @Roles(UserRole.admin, UserRole.editor)
  toggle(@Param('studentId') studentId: string, @Body() dto: ToggleAttendanceDto) {
    return this.attendanceService.toggle(studentId, dto.date);
  }
}
