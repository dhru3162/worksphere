import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';

import { SearchService } from './search.service.js';
import { SearchQueryDto } from './dto/search-query.dto.js';
import { ApiErrorResponseDto } from '../../common/dto/api-error-response.dto.js';
import { ApiResponseDto } from '../../common/dto/api-response.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';

@ApiTags('Search')
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('tasks')
  @ApiOperation({
    summary: 'Search tasks',
    description:
      'Search tasks using PostgreSQL Full Text Search within accessible workspaces and projects.',
  })
  @ApiQuery({
    name: 'q',
    required: true,
    example: 'backend authentication',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    example: 20,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid search parameters.',
  })
  @ApiOkResponse({
    description: 'Tasks retrieved successfully.',
    schema: {
      allOf: [
        { $ref: getSchemaPath(ApiResponseDto) },
        {
          properties: {
            data: {
              type: 'object',
              properties: {
                query: { type: 'string' },
                total: { type: 'number' },
                results: {
                  type: 'array',
                  items: {
                    type: 'object',
                  },
                },
              },
            },
          },
        },
      ],
    },
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid search query.',
  })
  @ApiInternalServerErrorResponse({
    type: ApiErrorResponseDto,
    description: 'Internal server error.',
  })
  async searchTasks(
    @Query() queryDto: SearchQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.searchService.searchTasks(queryDto.q, queryDto.limit, user.id);
  }
}
