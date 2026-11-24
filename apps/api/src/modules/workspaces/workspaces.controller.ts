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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { WorkspacesService } from './workspaces.service.js';
import { CreateWorkspaceDto } from './dto/create-workspace.dto.js';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';

@ApiTags('Workspaces')
@ApiBearerAuth()
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ResponseMessage('Workspace created successfully')
  @ApiOperation({ summary: 'Create a new workspace' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Workspace successfully created.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Validation failed or empty name.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required.',
  })
  createWorkspace(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWorkspaceDto,
  ) {
    return this.workspacesService.createWorkspace(user.id, dto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('User workspaces retrieved successfully')
  @ApiOperation({
    summary: "List authenticated user's accessible workspaces",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of workspaces user owns or is member of.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required.',
  })
  getUserWorkspaces(@CurrentUser() user: AuthenticatedUser) {
    return this.workspacesService.getUserWorkspaces(user.id);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Workspace details retrieved successfully')
  @ApiOperation({ summary: 'Get workspace details by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Workspace details returned successfully.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Requester is not a member of this workspace.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Workspace does not exist.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required.',
  })
  getWorkspaceById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.workspacesService.getWorkspaceById(user.id, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Workspace updated successfully')
  @ApiOperation({
    summary: 'Update workspace details (Owner or Admin only)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Workspace successfully updated.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Validation error or empty update payload.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Requester lacks OWNER or ADMIN role in this workspace.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Workspace does not exist.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required.',
  })
  updateWorkspace(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    return this.workspacesService.updateWorkspace(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Workspace deleted successfully')
  @ApiOperation({ summary: 'Delete a workspace (Owner only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Workspace successfully deleted.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only the workspace owner can delete the workspace.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Workspace does not exist.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required.',
  })
  deleteWorkspace(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.workspacesService.deleteWorkspace(user.id, id);
  }
}
