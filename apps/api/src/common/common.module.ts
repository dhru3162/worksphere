import { Global, Module } from '@nestjs/common';
import { AppLoggerService } from './services/app-logger.service.js';
import { RequestContextService } from './services/request-context.service.js';
import { AuthorizationService } from './services/authorization.service.js';
import { RolesGuard } from './guards/roles.guard.js';
import { PermissionsGuard } from './guards/permissions.guard.js';

@Global()
@Module({
  providers: [
    AppLoggerService,
    RequestContextService,
    AuthorizationService,
    RolesGuard,
    PermissionsGuard,
  ],
  exports: [
    AppLoggerService,
    RequestContextService,
    AuthorizationService,
    RolesGuard,
    PermissionsGuard,
  ],
})
export class CommonModule {}
