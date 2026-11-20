import { ApiProperty } from '@nestjs/swagger';

export class ApiErrorResponseDto {
  @ApiProperty({ example: false })
  success: boolean;

  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Validation failed' })
  message: string;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({
    example: '2026-11-20T10:00:00.000Z',
  })
  timestamp: string;

  @ApiProperty({
    example: '/api/v1/search/tasks',
  })
  path: string;

  @ApiProperty({
    example: 'a1b2c3d4-e5f6-7890',
  })
  requestId: string;
}
