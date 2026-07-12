import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ListAuditLogsDto } from './dto/list-audit-logs.dto';
import { AuditService } from './audit.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user';

@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.admin, UserRole.manager)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('students')
  listStudents(@Query() query: ListAuditLogsDto) {
    return this.auditService.listStudentChanges(query);
  }

  @Post(':id/revert')
  revert(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.auditService.revertStudentChange(id, user.id);
  }
}
