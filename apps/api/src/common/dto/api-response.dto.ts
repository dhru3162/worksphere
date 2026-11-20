import { ApiProperty } from '@nestjs/swagger';

export class ApiResponseDto<T> {
  @ApiProperty({
    example: true,
    description: 'Indicates whether the request was successful.',
  })
  success: boolean;

  @ApiProperty({
    example: 'Request successful',
    description: 'Human-readable response message.',
  })
  message: string;

  @ApiProperty({
    description: 'Actual response payload.',
  })
  data: T;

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
