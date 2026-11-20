import { Global, Module } from '@nestjs/common';
import { AppLoggerService } from './services/app-logger.service.js';
import { RequestContextService } from './services/request-context.service.js';

@Global()
@Module({
  providers: [AppLoggerService, RequestContextService],
  exports: [AppLoggerService, RequestContextService],
})
export class CommonModule {}
