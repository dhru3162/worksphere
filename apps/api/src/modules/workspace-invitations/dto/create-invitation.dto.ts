import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ASSIGNABLE_ROLES } from '../../workspaces/workspace-role.util.js';
import { WorkspaceRole } from '../../../generated/prisma/enums.js';

export class CreateInvitationDto {
  @ApiProperty({ example: 'teammate@company.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'A valid email address is required' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ enum: ASSIGNABLE_ROLES, example: WorkspaceRole.MEMBER })
  @IsIn(ASSIGNABLE_ROLES, {
    message: 'Role must be one of ADMIN, MEMBER or GUEST',
  })
  role!: (typeof ASSIGNABLE_ROLES)[number];

  @ApiPropertyOptional({
    type: [String],
    description:
      'Custom access: when provided, replaces the role default for customizable permissions (MEMBER/GUEST only).',
    example: ['projects.view', 'tasks.view', 'tasks.edit'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  permissions?: string[];
}
