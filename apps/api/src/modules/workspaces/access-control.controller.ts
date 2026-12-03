import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { WorkspaceRole } from '../../generated/prisma/enums.js';
import {
  PERMISSION_GROUPS,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_DESCRIPTIONS,
} from './workspace-permissions.js';

@ApiTags('Access Control')
@ApiBearerAuth()
@Controller('access-control')
export class AccessControlController {
  // Static, non-sensitive: also shown to invitees before they sign in.
  @Public()
  @Get('catalog')
  @ResponseMessage('Access catalog retrieved successfully')
  @ApiOperation({
    summary:
      'Roles, their default permissions and the customizable permission set',
  })
  getCatalog() {
    return {
      groups: PERMISSION_GROUPS,
      roles: Object.values(WorkspaceRole).map((role) => ({
        role,
        description: ROLE_DESCRIPTIONS[role],
        permissions: ROLE_DEFAULT_PERMISSIONS[role],
      })),
    };
  }
}
