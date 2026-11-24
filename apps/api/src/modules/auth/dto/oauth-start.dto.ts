import { IsIn, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import type { OAuthIntent } from '../oauth.types.js';

export class OAuthStartDto {
  @ApiPropertyOptional({ enum: ['login', 'signup'], default: 'login' })
  @IsOptional()
  @IsIn(['login', 'signup'])
  intent: OAuthIntent = 'login';
}
