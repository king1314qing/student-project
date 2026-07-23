import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateStudentVisitDto } from './dto/create-student-visit.dto';
import { ListStudentVisitsDto } from './dto/list-student-visits.dto';
import { StudentVisitsService } from './student-visits.service';

@Controller('student-visits')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StudentVisitsController {
  constructor(private readonly studentVisitsService: StudentVisitsService) {}

  @Get()
  list(@Query() query: ListStudentVisitsDto) {
    return this.studentVisitsService.list(query);
  }

  @Post()
  @Roles(UserRole.admin, UserRole.editor)
  create(@Body() dto: CreateStudentVisitDto) {
    return this.studentVisitsService.create(dto);
  }
}
