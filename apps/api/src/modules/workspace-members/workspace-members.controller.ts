import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { WorkspaceMembersService } from './workspace-members.service.js';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto.js';
import {
  WorkspaceRolesGuard,
  type WorkspaceScopedRequest,
} from '../workspaces/guards/workspace-roles.guard.js';
import { WorkspaceRoles } from '../workspaces/decorators/workspace-roles.decorator.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { WorkspaceRole } from '../../generated/prisma/enums.js';
import type { WorkspaceMembership } from '../workspaces/workspace-access.service.js';

const MANAGERS = [WorkspaceRole.OWNER, WorkspaceRole.ADMIN];

@ApiTags('Workspace Members')
@ApiBearerAuth()
@UseGuards(WorkspaceRolesGuard)
@Controller('workspaces/:id')
export class WorkspaceMembersController {
  constructor(private readonly members: WorkspaceMembersService) {}

  // Populated by WorkspaceRolesGuard for every route on this controller.
  private membership(req: WorkspaceScopedRequest): WorkspaceMembership {
    return req.workspaceMembership as WorkspaceMembership;
  }

  @Get('members')
  @ResponseMessage('Workspace members retrieved successfully')
  @ApiOperation({ summary: 'List members of a workspace' })
  listMembers(@Param('id') id: string) {
    return this.members.listMembers(id);
  }

  @Patch('members/:userId')
  @WorkspaceRoles(...MANAGERS)
  @ResponseMessage('Member access updated successfully')
  @ApiOperation({
    summary: 'Change a member role or custom access (OWNER/ADMIN)',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Insufficient role.',
  })
  updateAccess(
    @Req() req: WorkspaceScopedRequest,
    @Param('userId') userId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.members.updateAccess(this.membership(req), userId, dto);
  }

  @Delete('members/:userId')
  @WorkspaceRoles(...MANAGERS)
  @ResponseMessage('Member removed successfully')
  @ApiOperation({ summary: 'Remove a member from the workspace (OWNER/ADMIN)' })
  removeMember(
    @Req() req: WorkspaceScopedRequest,
    @Param('userId') userId: string,
  ) {
    return this.members.removeMember(this.membership(req), userId);
  }

  @Post('leave')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('You have left the workspace')
  @ApiOperation({ summary: 'Leave the workspace (not allowed for the owner)' })
  leave(@Req() req: WorkspaceScopedRequest) {
    return this.members.leaveWorkspace(this.membership(req));
  }
}
