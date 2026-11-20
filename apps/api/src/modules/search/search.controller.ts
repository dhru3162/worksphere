import { Controller, Get, Query } from '@nestjs/common';
import { SearchQueryDto } from './dto/search-query.dto.js';
import { SearchService } from './search.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('tasks')
  async searchTasks(@Query() queryDto: SearchQueryDto) {
    return this.searchService.searchTasks(queryDto.q, queryDto.limit);
  }
}
