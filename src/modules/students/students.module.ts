import { Module } from '@nestjs/common';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditModule } from '../audit/audit.module';
import { KnowledgeBaseModule } from '../knowledge-base/knowledge-base.module';
import { StudentsController } from './students.controller';
import { StudentsRepository } from './students.repository';
import { StudentsService } from './students.service';

@Module({
  imports: [AuditModule, KnowledgeBaseModule],
  controllers: [StudentsController],
  providers: [StudentsRepository, StudentsService, RolesGuard],
})
export class StudentsModule {}
