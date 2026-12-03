import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import {
  WorkspaceInvitationsAdminController,
  WorkspaceInvitationsController,
} from './workspace-invitations.controller.js';
import { WorkspaceInvitationsService } from './workspace-invitations.service.js';

@Module({
  // AuthModule exports EmailService; WorkspacesModule exports the membership guard.
  imports: [AuthModule, WorkspacesModule],
  controllers: [
    WorkspaceInvitationsAdminController,
    WorkspaceInvitationsController,
  ],
  providers: [WorkspaceInvitationsService],
})
export class WorkspaceInvitationsModule {}
