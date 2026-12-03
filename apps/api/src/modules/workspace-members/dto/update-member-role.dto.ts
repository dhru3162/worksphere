import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
} from 'class-validator';
import { ASSIGNABLE_ROLES } from '../../workspaces/workspace-role.util.js';
import { WorkspaceRole } from '../../../generated/prisma/enums.js';

export class UpdateMemberRoleDto {
  @ApiPropertyOptional({
    enum: ASSIGNABLE_ROLES,
    example: WorkspaceRole.MEMBER,
  })
  @IsOptional()
  @IsIn(ASSIGNABLE_ROLES, {
    message: 'Role must be one of ADMIN, MEMBER or GUEST',
  })
  role?: (typeof ASSIGNABLE_ROLES)[number];

  @ApiPropertyOptional({
    type: [String],
    description: 'Custom access for MEMBER/GUEST; replaces the role default.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  permissions?: string[];

  @ApiPropertyOptional({
    description: 'Drop custom access and use the role default.',
  })
  @IsOptional()
  @IsBoolean()
  resetToRoleDefaults?: boolean;
}
