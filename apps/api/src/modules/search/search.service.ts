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
    userId: string,
  ): Promise<SearchTasksResponse> {
    this.logger.log(`Searching tasks for user ${userId}`, SearchService.name);

    const tasks = await this.prisma.$queryRaw<TaskSearchResult[]>`
      SELECT
        t.id,
        t.title,
        t.description,
        t.status,
        t.priority,
        t."dueDate",
        t."createdAt",
        ts_rank(
          to_tsvector(
            'english',
            coalesce(t.title, '') || ' ' || coalesce(t.description, '')
          ),
          plainto_tsquery('english', ${query})
        ) AS rank
      FROM "Task" t
      INNER JOIN "Project" p
        ON p.id = t."projectId"
      WHERE
        to_tsvector(
          'english',
          coalesce(t.title, '') || ' ' || coalesce(t.description, '')
        ) @@ plainto_tsquery('english', ${query})
        AND (
          -- Workspace owner
          EXISTS (
            SELECT 1
            FROM "Workspace" w
            WHERE w.id = p."workspaceId"
              AND w."ownerId" = ${userId}
          )

          -- Workspace member
          OR EXISTS (
            SELECT 1
            FROM "WorkspaceMember" wm
            WHERE wm."workspaceId" = p."workspaceId"
              AND wm."userId" = ${userId}
          )

          -- Project creator
          OR p."createdById" = ${userId}

          -- Project member
          OR EXISTS (
            SELECT 1
            FROM "ProjectMember" pm
            WHERE pm."projectId" = p.id
              AND pm."userId" = ${userId}
          )
        )
      ORDER BY rank DESC, t."createdAt" DESC, t.id DESC
      LIMIT ${limit};
    `;

    this.logger.log(
      `Found ${tasks.length} accessible matching tasks`,
      SearchService.name,
    );

    return {
      query,
      total: tasks.length,
      results: tasks,
    };
  }
}
