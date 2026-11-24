import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AppService, type HealthStatus } from './app.service.js';
import { Public } from './common/decorators/public.decorator.js';
import { ResponseMessage } from './common/decorators/response-message.decorator.js';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'System health check' })
  @ResponseMessage('System health check completed')
  @ApiResponse({
    status: 200,
    description: 'Detailed system health status and dependencies summary',
  })
  async getHealth(): Promise<HealthStatus> {
    return this.appService.getHealth();
  }
}
