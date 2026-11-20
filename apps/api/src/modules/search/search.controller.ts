import { Controller, Get, Query } from '@nestjs/common';
import { SearchQueryDto } from './dto/search-query.dto.js';
import { SearchService, SearchTasksResponse } from './search.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('tasks')
  async searchTasks(
    @Query() queryDto: SearchQueryDto,
  ): Promise<SearchTasksResponse> {
    return this.searchService.searchTasks(queryDto.q, queryDto.limit);
  }
}
