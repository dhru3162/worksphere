import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateWorkspaceDto {
  @ApiPropertyOptional({
    description: 'Updated name of the workspace',
    example: 'Acme Product & Tech',
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Workspace name must be a string' })
  @IsNotEmpty({ message: 'Workspace name cannot be empty when provided' })
  @MinLength(2, {
    message: 'Workspace name must be at least 2 characters long',
  })
  @MaxLength(100, { message: 'Workspace name cannot exceed 100 characters' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated description of the workspace',
    example: 'Updated team workspace for product planning and sprints.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(500, { message: 'Description cannot exceed 500 characters' })
  description?: string | null;
}
