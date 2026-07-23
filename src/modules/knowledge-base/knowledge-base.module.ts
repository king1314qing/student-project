import { Module } from '@nestjs/common';
import { KnowledgeBaseService } from './knowledge-base.service';
import { ObsidianSyncService } from './obsidian-sync.service';

@Module({
  providers: [KnowledgeBaseService, ObsidianSyncService],
  exports: [KnowledgeBaseService],
})
export class KnowledgeBaseModule {}
