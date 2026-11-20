import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { AppLoggerService } from '../../common/services/app-logger.service.js';

export interface TaskSearchResult {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: Date | null;
  createdAt: Date;
  rank: number;
}

export interface SearchTasksResponse {
  query: string;
  total: number;
  results: TaskSearchResult[];
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {}

  async searchTasks(
    query: string,
    limit: number,
  ): Promise<SearchTasksResponse> {
    this.logger.log(`Searching tasks with query: ${query}`, SearchService.name);
    const tasks = await this.prisma.$queryRaw<TaskSearchResult[]>`
      SELECT
        id,
        title,
        description,
        status,
        priority,
        "dueDate",
        "createdAt",
        ts_rank(
          to_tsvector(
            'english',
            coalesce(title, '') || ' ' || coalesce(description, '')
          ),
          plainto_tsquery('english', ${query})
        ) AS rank
      FROM "Task"
      WHERE to_tsvector(
        'english',
        coalesce(title, '') || ' ' || coalesce(description, '')
      )
      @@ plainto_tsquery('english', ${query})
      ORDER BY rank DESC, "createdAt" DESC, id DESC
      LIMIT ${limit};
    `;
    this.logger.log(`Found ${tasks.length} matching tasks`, SearchService.name);

    return {
      query,
      total: tasks.length,
      results: tasks,
    };
  }
}
