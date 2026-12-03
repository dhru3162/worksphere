import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WorkspaceInvitationsService } from './workspace-invitations.service.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';
import { InvitationTokenDto } from './dto/invitation-token.dto.js';
import {
  WorkspaceRolesGuard,
  type WorkspaceScopedRequest,
} from '../workspaces/guards/workspace-roles.guard.js';
import { WorkspaceRoles } from '../workspaces/decorators/workspace-roles.decorator.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { WorkspaceRole } from '../../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import type { WorkspaceMembership } from '../workspaces/workspace-access.service.js';

const MANAGERS = [WorkspaceRole.OWNER, WorkspaceRole.ADMIN];

/** Admin-facing: manage invitations of one workspace. */
@ApiTags('Workspace Invitations')
@ApiBearerAuth()
@UseGuards(WorkspaceRolesGuard)
@WorkspaceRoles(...MANAGERS)
@Controller('workspaces/:id/invitations')
export class WorkspaceInvitationsAdminController {
  constructor(private readonly invitations: WorkspaceInvitationsService) {}

  // Populated by WorkspaceRolesGuard for every route on this controller.
  private membership(req: WorkspaceScopedRequest): WorkspaceMembership {
    return req.workspaceMembership as WorkspaceMembership;
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ResponseMessage('Invitation created successfully')
  @ApiOperation({ summary: 'Invite someone to the workspace by email' })
  create(
    @Req() req: WorkspaceScopedRequest,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitations.createInvitation(
      this.membership(req),
      dto,
      user.name ?? user.email,
    );
  }

  @Get()
  @ResponseMessage('Pending invitations retrieved successfully')
  @ApiOperation({ summary: 'List pending invitations' })
  list(@Param('id') id: string) {
    return this.invitations.listPending(id);
  }

  @Delete(':invitationId')
  @ResponseMessage('Invitation revoked')
  @ApiOperation({ summary: 'Revoke a pending invitation' })
  revoke(
    @Req() req: WorkspaceScopedRequest,
    @Param('invitationId') invitationId: string,
  ) {
    return this.invitations.revoke(this.membership(req), invitationId);
  }

  @Post(':invitationId/resend')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Invitation resent')
  @ApiOperation({ summary: 'Resend an invitation with a fresh link' })
  resend(
    @Req() req: WorkspaceScopedRequest,
    @CurrentUser() user: AuthenticatedUser,
    @Param('invitationId') invitationId: string,
  ) {
    return this.invitations.resend(
      this.membership(req),
      invitationId,
      user.name ?? user.email,
    );
  }
}

/** Invitee-facing: act on an invitation using its secret token. */
@ApiTags('Workspace Invitations')
@Controller('invitations')
export class WorkspaceInvitationsController {
  constructor(private readonly invitations: WorkspaceInvitationsService) {}

  @Public()
  @Get('preview')
  @ResponseMessage('Invitation details retrieved successfully')
  @ApiOperation({ summary: 'Preview an invitation before signing in' })
  preview(@Query('token') token: string) {
    return this.invitations.preview(token ?? '');
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ResponseMessage('Invitation accepted')
  @ApiOperation({ summary: 'Accept an invitation and join the workspace' })
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InvitationTokenDto,
  ) {
    return this.invitations.accept(user.id, user.email, dto.token);
  }

  @Post('decline')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ResponseMessage('Invitation declined')
  @ApiOperation({ summary: 'Decline an invitation' })
  decline(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InvitationTokenDto,
  ) {
    return this.invitations.decline(user.email, dto.token);
  }
}
