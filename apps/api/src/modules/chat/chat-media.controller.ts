import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import type { Request, Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { ChatAttachmentsService } from './chat-attachments.service.js';
import { ChatRateLimit, ChatRateLimitGuard } from './chat-rate-limit.js';
import { ChatMediaService, type MediaMode } from './chat-media.service.js';
import { ChatService } from './chat.service.js';

class MediaTicketDto {
  @ApiProperty({ enum: ['inline', 'download'] })
  @IsIn(['inline', 'download'])
  mode: MediaMode;
}

function normalizeRange(header: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const from = match[1] ? Number(match[1]) : null;
  const to = match[2] ? Number(match[2]) : null;
  const start = from ?? Math.max(size - (to ?? 0), 0);
  const end = from === null ? size - 1 : Math.min(to ?? size - 1, size - 1);
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    (to !== null && !Number.isSafeInteger(to)) ||
    start >= size ||
    start > end
  )
    return null;
  return `bytes=${start}-${end}`;
}

@ApiTags('Chat')
@Controller(
  'workspaces/:workspaceId/chat/conversations/:id/messages/:messageId/attachments/:attachmentId/media',
)
export class ChatMediaController {
  constructor(
    private readonly media: ChatMediaService,
    private readonly chat: ChatService,
    private readonly attachments: ChatAttachmentsService,
  ) {}

  @Post('ticket')
  @Header('Cache-Control', 'private, no-store')
  @ApiBearerAuth()
  @UseGuards(ChatRateLimitGuard)
  @ChatRateLimit('MEDIA_TICKET')
  @ApiOperation({ summary: 'Create a session-bound media ticket' })
  async issue(
    @Param('workspaceId') workspaceId: string,
    @Param('id') conversationId: string,
    @Param('messageId') messageId: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: MediaTicketDto,
  ) {
    return this.media.issue(
      { workspaceId, conversationId, messageId, attachmentId },
      user,
      dto.mode,
    );
  }

  @Get('thumbnail')
  @ApiBearerAuth()
  @UseGuards(ChatRateLimitGuard)
  @ChatRateLimit('MEDIA_TICKET')
  @ApiOperation({ summary: 'Get a low-resolution photo thumbnail' })
  @Header('Cache-Control', 'private, no-store')
  thumbnail(
    @Param('workspaceId') workspaceId: string,
    @Param('id') conversationId: string,
    @Param('messageId') messageId: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chat.thumbnail(
      workspaceId,
      conversationId,
      userId,
      messageId,
      attachmentId,
    );
  }

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Stream private attachment bytes with optional HTTP Range',
  })
  @ApiOkResponse({
    description: 'Attachment bytes or a partial content response',
  })
  @Header('Cache-Control', 'private, no-store')
  @Header('Referrer-Policy', 'no-referrer')
  async stream(
    @Param('workspaceId') workspaceId: string,
    @Param('id') conversationId: string,
    @Param('messageId') messageId: string,
    @Param('attachmentId') attachmentId: string,
    @Query('ticket') ticket: string,
    @Headers('range') range: string | undefined,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const { file, inline } = await this.media.authorize(
      { workspaceId, conversationId, messageId, attachmentId },
      ticket,
    );
    const normalized = range ? normalizeRange(range, file.size) : null;
    response.setHeader('Accept-Ranges', 'bytes');
    if (range && !normalized) {
      response.setHeader('Content-Range', `bytes */${file.size}`);
      throw new HttpException(
        'Requested range is not supported',
        HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
      );
    }
    const filename = encodeURIComponent(
      Buffer.from(file.fileName).toString('utf8'),
    ).replace(
      /[()']/g,
      (character) => '%' + character.charCodeAt(0).toString(16),
    );
    response.setHeader(
      'Content-Type',
      inline ? file.mimeType : 'application/octet-stream',
    );
    response.setHeader(
      'Content-Disposition',
      inline ? 'inline' : `attachment; filename*=UTF-8''${filename}`,
    );
    if (request.method === 'HEAD') {
      response.setHeader('Content-Length', file.size);
      response.end();
      return;
    }
    const result = await this.attachments.download(
      file,
      normalized ?? undefined,
    );
    if (normalized && !result.contentRange) {
      result.body.destroy();
      throw new ServiceUnavailableException(
        'The storage service could not seek in this attachment',
      );
    }
    if (result.contentRange) {
      response.status(HttpStatus.PARTIAL_CONTENT);
      response.setHeader('Content-Range', result.contentRange);
    }
    if (result.contentLength !== undefined)
      response.setHeader('Content-Length', result.contentLength);
    await pipeline(result.body, response).catch((error: unknown) => {
      if (!response.destroyed && !response.headersSent) throw error;
    });
  }
}
