import { Module } from '@nestjs/common';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditModule } from '../audit/audit.module';
import { StudentsController } from './students.controller';
import { StudentsRepository } from './students.repository';
import { StudentsService } from './students.service';

@Module({
  imports: [AuditModule],
  controllers: [StudentsController],
  providers: [StudentsRepository, StudentsService, RolesGuard],
})
export class StudentsModule {}
