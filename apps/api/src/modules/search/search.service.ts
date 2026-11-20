import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service.js';

interface TaskSearchResult {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: Date | null;
  createdAt: Date;
  rank: number;
}

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async searchTasks(query: string, limit: number) {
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

    return {
      query,
      total: tasks.length,
      results: tasks,
    };
  }
}
