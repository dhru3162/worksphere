import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { Module } from '@nestjs/common';
import { WorkspacesController } from './workspaces.controller.js';
import { WorkspacesService } from './workspaces.service.js';
import { WorkspaceAccessService } from './workspace-access.service.js';
import { AccessControlController } from './access-control.controller.js';
import { WorkspaceRolesGuard } from './guards/workspace-roles.guard.js';

@Module({
  imports: [StorageModule],
  controllers: [WorkspacesController, AccessControlController],
  providers: [WorkspacesService, WorkspaceAccessService, WorkspaceRolesGuard],
  exports: [WorkspacesService, WorkspaceAccessService, WorkspaceRolesGuard],
})
export class WorkspacesModule {}
