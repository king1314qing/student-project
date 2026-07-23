import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateStudentDto } from './dto/create-student.dto';
import { ListStudentsDto } from './dto/list-students.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { StudentsService } from './students.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { UploadedStudyReport } from '../knowledge-base/knowledge-base.service';

@Controller('students')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get('dashboard')
  dashboard() {
    return this.studentsService.dashboard();
  }

  @Get()
  list(@Query() query: ListStudentsDto) {
    return this.studentsService.list(query);
  }

  @Get(':id/knowledge-base')
  knowledgeBase(@Param('id') id: string) {
    return this.studentsService.knowledgeBase(id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.studentsService.findOne(id);
  }

  @Post(':id/study-reports')
  @Roles(UserRole.admin, UserRole.editor)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 1024 * 1024 } }))
  uploadStudyReport(@Param('id') id: string, @UploadedFile() file?: UploadedStudyReport) {
    if (!file) {
      throw new AppError(ErrorCode.ValidationError, '请先选择学习报告文件', HttpStatus.BAD_REQUEST);
    }
    return this.studentsService.uploadStudyReport(id, file);
  }

  @Post()
  @Roles(UserRole.admin, UserRole.editor)
  create(@Body() dto: CreateStudentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.studentsService.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(UserRole.admin, UserRole.editor)
  update(@Param('id') id: string, @Body() dto: UpdateStudentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.studentsService.update(id, dto, user.id);
  }

  @Delete(':id')
  @Roles(UserRole.admin, UserRole.editor)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.studentsService.remove(id, user.id);
  }

  @Post(':id/restore')
  @Roles(UserRole.admin, UserRole.editor)
  restore(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.studentsService.restore(id, user.id);
  }
}
