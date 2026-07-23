import { Module } from '@nestjs/common';
import { RolesGuard } from '../../common/guards/roles.guard';
import { StudentVisitsController } from './student-visits.controller';
import { StudentVisitsService } from './student-visits.service';

@Module({
  controllers: [StudentVisitsController],
  providers: [StudentVisitsService, RolesGuard],
})
export class StudentVisitsModule {}
