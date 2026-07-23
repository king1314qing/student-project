import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Student } from '@prisma/client';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join, parse } from 'node:path';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../common/database/prisma.service';

type StudyReportNote = {
  id: string;
  reportDate: Date;
  fileName: string;
  content: string;
};

/** Writes system-managed student records to an Obsidian Vault. Obsidian edits never write back. */
@Injectable()
export class ObsidianSyncService implements OnModuleInit {
  private readonly logger = new Logger(ObsidianSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppConfig>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.syncExistingKnowledgeBases();
  }

  async syncProfile(student: Student, content: string): Promise<void> {
    await this.writeNote(student, '学生档案.md', content, '学生档案');
  }

  async syncStudyReport(student: Student, report: StudyReportNote): Promise<void> {
    const date = report.reportDate.toISOString().slice(0, 10);
    const reportName = this.safeSegment(parse(basename(report.fileName)).name);
    await this.writeNote(
      student,
      join('学习报告', `${date}--${reportName}--${report.id}.md`),
      `# ${student.fullName}｜当日学习报告\n\n- 日期：${date}\n- 原始文件：${report.fileName}\n\n---\n\n${report.content}\n`,
      '学习报告',
    );
  }

  async syncAttendance(student: Student, date: string, content: string): Promise<void> {
    await this.writeNote(student, join('签到记录', `${date}.md`), content, '签到记录');
  }

  private async syncExistingKnowledgeBases(): Promise<void> {
    if (!this.vaultPath) return;

    try {
      const knowledgeBases = await this.prisma.studentKnowledgeBase.findMany({
        include: {
          student: true,
          studyReports: true,
          entries: { where: { source: 'attendance' } },
        },
      });

      for (const knowledgeBase of knowledgeBases) {
        await this.syncProfile(knowledgeBase.student, knowledgeBase.content);
        for (const report of knowledgeBase.studyReports) await this.syncStudyReport(knowledgeBase.student, report);
        for (const entry of knowledgeBase.entries) {
          const date = entry.sourceKey.replace(/^attendance:/, '');
          await this.syncAttendance(knowledgeBase.student, date, entry.content);
        }
      }
      this.logger.log(`Obsidian initial sync completed for ${knowledgeBases.length} student knowledge bases.`);
    } catch (error) {
      this.logger.error(`Obsidian initial sync failed: ${this.errorMessage(error)}`);
    }
  }

  private get vaultPath(): string {
    return this.configService.get<string>('obsidianVaultPath')?.trim() ?? '';
  }

  private async writeNote(student: Student, relativePath: string, content: string, documentName: string): Promise<void> {
    if (!this.vaultPath) return;

    try {
      const studentDirectory = `${this.safeSegment(student.fullName)}__${this.safeSegment(student.studentNumber)}`;
      const path = join(this.vaultPath, '九科智考学生档案', studentDirectory, relativePath);
      await mkdir(join(path, '..'), { recursive: true });
      await writeFile(path, content, 'utf8');
    } catch (error) {
      this.logger.error(`Unable to sync ${student.fullName}'s ${documentName} to Obsidian: ${this.errorMessage(error)}`);
    }
  }

  private safeSegment(value: string): string {
    const normalized = value.normalize('NFKC').trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ');
    return normalized || '未命名';
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
