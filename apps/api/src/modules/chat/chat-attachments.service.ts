import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { createConnection } from 'node:net';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import { StorageService } from '../../infrastructure/storage/storage.service.js';
import { ChatUpload } from '../../database/mongodb/schemas/chat-upload.schema.js';
import { ChatMessage } from '../../database/mongodb/schemas/chat-message.schema.js';

export const attachmentCount = 4;
export const attachmentBytes = 200 * 1024 * 1024;

export const previewableImages = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
export const playableVideos = new Set([
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
]);

export interface ChatAttachment {
  id: string;
  key: string;
  fileName: string;
  mimeType: string;
  preview?: string;
  size: number;
}

@Injectable()
export class ChatAttachmentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ChatAttachmentsService.name);
  private readonly scannerLogger = new Logger('ClamAV');
  private readonly bucket?: string;
  private readonly host?: string;
  private readonly port: number;
  private timer?: ReturnType<typeof setInterval>;
  private cleanupRunning = false;

  constructor(
    config: ConfigService,
    private readonly storage: StorageService,
    @InjectModel(ChatUpload.name) private readonly staged: Model<ChatUpload>,
    @InjectModel(ChatMessage.name)
    private readonly messages: Model<ChatMessage>,
  ) {
    this.bucket = config.get<string>('CHAT_B2_BUCKET_NAME')?.trim();
    this.host = config.get<string>('CHAT_CLAMAV_HOST')?.trim();
    this.port = Number(config.get('CHAT_CLAMAV_PORT') ?? 3310);
  }

  get enabled() {
    return (
      !!this.bucket &&
      this.bucket !== this.storage.getBucketName() &&
      !!this.host &&
      Number.isInteger(this.port) &&
      this.port > 0 &&
      this.port <= 65535
    );
  }

  async onModuleInit() {
    if (!this.host) {
      this.scannerLogger.log(
        'ClamAV connection check skipped: CHAT_CLAMAV_HOST is not configured',
      );
    } else if (
      Number.isInteger(this.port) &&
      this.port > 0 &&
      this.port <= 65535
    ) {
      try {
        if ((await this.clamd('zPING', 2_000)) !== 'PONG')
          throw new Error('Unexpected ping response');
        this.scannerLogger.log('ClamAV connected successfully!');
      } catch {
        this.scannerLogger.warn(
          'Failed to connect to ClamAV at startup. File scans will retry on upload.',
        );
      }
    } else {
      this.scannerLogger.warn(
        'ClamAV connection check skipped: invalid CHAT_CLAMAV_PORT',
      );
    }
    if (!this.enabled) return;
    this.timer = setInterval(() => void this.expireUploads(), 15 * 60_000);
    this.timer.unref();
    void this.expireUploads();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async stage(
    conversationId: string,
    userId: string,
    draftId: string,
    file: Express.Multer.File,
  ) {
    const [attachment] = await this.upload(
      conversationId,
      [file],
      async (entry) => {
        await this.staged.create({
          ...entry,
          conversationId,
          userId,
          draftId,
          expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
        });
      },
    );
    if (!attachment) throw new BadRequestException('Choose a file');
    await this.staged.updateOne({ id: attachment.id }, { ready: true }).exec();
    const { id, fileName, mimeType, size, preview } = attachment;
    return { id, fileName, mimeType, size, preview };
  }

  async forMessage(
    conversationId: string,
    userId: string,
    draftId: string,
    ids: string[],
  ): Promise<ChatAttachment[]> {
    const scope = {
      conversationId,
      userId,
      draftId,
      id: { $in: ids },
      purging: false,
      ready: true,
    };
    const reserved = await this.staged
      .updateMany(
        { ...scope, expiresAt: { $gt: new Date() } },
        { $max: { expiresAt: new Date(Date.now() + 60 * 60_000) } },
      )
      .exec();
    if (reserved.matchedCount !== ids.length) {
      throw new BadRequestException(
        'An attachment is unavailable or expired. Remove it and select it again.',
      );
    }
    const rows = await this.staged.find(scope).lean().exec();
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids.map((id) => {
      const row = byId.get(id);
      if (!row)
        throw new BadRequestException('An attachment is no longer available');
      const { key, fileName, mimeType, size, preview } = row;
      return { id, key, fileName, mimeType, size, preview };
    });
  }

  private async expireUploads() {
    if (this.cleanupRunning || !this.bucket) return;
    this.cleanupRunning = true;
    try {
      for (let count = 0; count < 20; count++) {
        const staging = await this.staged
          .findOneAndUpdate(
            { expiresAt: { $lte: new Date() } },
            { purging: true, expiresAt: new Date(Date.now() + 30 * 60_000) },
            { returnDocument: 'after', sort: { expiresAt: 1 } },
          )
          .lean()
          .exec();
        if (!staging) break;
        // A client can lose the send response after the message was committed.
        const published = await this.messages.exists({
          conversationId: staging.conversationId,
          senderId: staging.userId,
          clientMessageId: staging.draftId,
          'attachments.key': staging.key,
        });
        if (!published) await this.storage.deleteFile(staging.key, this.bucket);
        await this.staged.deleteOne({ _id: staging._id }).exec();
      }
    } catch {
      this.logger.warn(
        'Could not clean up expired chat uploads. Cleanup will retry.',
      );
    } finally {
      this.cleanupRunning = false;
    }
  }

  async upload(
    conversationId: string,
    files: Express.Multer.File[],
    beforeUpload?: (attachment: ChatAttachment) => Promise<void>,
  ) {
    const bucket = await this.privateBucket();
    const verified = [];
    for (const file of files) {
      if (file.size < 1 || file.size > attachmentBytes) {
        throw new BadRequestException('Choose a nonempty file up to 200 MB');
      }
      await this.scan(file.path);
      const header = await open(file.path, 'r');
      let detected: Awaited<ReturnType<typeof fileTypeFromBuffer>>;
      try {
        const bytes = Buffer.alloc(4096);
        const { bytesRead } = await header.read(bytes, 0, bytes.length, 0);
        detected = await fileTypeFromBuffer(bytes.subarray(0, bytesRead)).catch(
          () => undefined,
        );
      } finally {
        await header.close();
      }
      const mimeType = detected?.mime ?? 'application/octet-stream';
      const preview = previewableImages.has(mimeType)
        ? await this.thumbnail(file.path)
        : undefined;
      const id = randomUUID();
      const fileName =
        basename(file.originalname.replace(/\\/g, '/'))
          .replace(/[^\p{L}\p{N} ._()-]/gu, '_')
          .trim()
          .slice(0, 140) || 'attachment';
      const key = `chat/${conversationId}/${id}.${detected?.ext ?? 'bin'}`;
      verified.push({
        file,
        attachment: {
          id,
          key,
          fileName,
          size: file.size,
          mimeType,
          preview,
        },
      });
    }
    const uploaded: ChatAttachment[] = [];
    try {
      for (const { file, attachment } of verified) {
        await beforeUpload?.(attachment);
        const stream = createReadStream(file.path);
        try {
          await this.storage.uploadStream(
            attachment.key,
            stream,
            attachment.size,
            attachment.mimeType,
            bucket,
          );
        } finally {
          stream.destroy();
        }
        uploaded.push(attachment);
      }
      return uploaded;
    } catch (error) {
      await this.clean(uploaded);
      throw error;
    }
  }

  async clean(attachments: ChatAttachment[]) {
    await Promise.allSettled(
      attachments.map(({ key }) => this.storage.deleteFile(key, this.bucket)),
    );
  }

  async download(attachment: ChatAttachment, range?: string) {
    return this.storage.getFile(
      attachment.key,
      await this.privateBucket(),
      range,
    );
  }

  async legacyThumbnail(attachment: ChatAttachment) {
    const maxBytes = 5 * 1024 * 1024;
    if (
      attachment.size > maxBytes ||
      !previewableImages.has(attachment.mimeType)
    )
      return;
    const { body } = await this.download(attachment);
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of body) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > maxBytes) return;
      chunks.push(bytes);
    }
    return this.thumbnail(Buffer.concat(chunks, size));
  }

  private async thumbnail(source: string | Buffer) {
    const buffer = await sharp(source, {
      limitInputPixels: 30_000_000,
      sequentialRead: true,
    })
      .rotate()
      .resize(24, 24, { fit: 'inside', withoutEnlargement: true })
      .blur(1)
      .webp({ quality: 35 })
      .toBuffer()
      .catch(() => undefined);
    return buffer && buffer.length <= 4096
      ? `data:image/webp;base64,${buffer.toString('base64')}`
      : undefined;
  }

  private async privateBucket() {
    const bucket = this.bucket;
    if (
      !this.enabled ||
      !bucket ||
      !(await this.storage.isPrivateBucket(bucket).catch(() => false))
    ) {
      throw new ServiceUnavailableException(
        'Private chat storage is unavailable',
      );
    }
    return bucket;
  }

  private async scan(path: string) {
    const result = await this.clamd('zINSTREAM', 180_000, path);
    if (result === 'stream: OK') return;
    if (result.endsWith(' FOUND')) {
      throw new BadRequestException('The file did not pass its security scan');
    }
    throw new ServiceUnavailableException(
      'File scanning is temporarily unavailable',
    );
  }

  private clamd(
    command: 'zPING' | 'zINSTREAM',
    timeout: number,
    path?: string,
  ) {
    return new Promise<string>((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      const abort = new AbortController();
      let response = '';
      const unavailable = () =>
        fail(
          new ServiceUnavailableException(
            'File scanning is temporarily unavailable',
          ),
        );
      const fail = (error: Error) => {
        socket.destroy();
        reject(error);
      };
      const deadline = setTimeout(unavailable, timeout);
      socket.once('close', () => {
        clearTimeout(deadline);
        abort.abort();
      });
      socket.once('error', unavailable);
      socket.once('end', unavailable);
      socket.once('connect', () => {
        socket.write(command + '\0');
        if (!path) return;
        void (async () => {
          const signal = abort.signal;
          for await (const chunk of createReadStream(path, {
            highWaterMark: 64 * 1024,
            signal,
          })) {
            const length = Buffer.alloc(4);
            length.writeUInt32BE(chunk.length);
            socket.write(length);
            if (!socket.write(chunk)) await once(socket, 'drain', { signal });
          }
          socket.write(Buffer.alloc(4));
        })().catch(() => {
          if (!abort.signal.aborted) unavailable();
        });
      });
      socket.on('data', (chunk: Buffer) => {
        response += chunk.toString('utf8');
        if (response.length > 1024) return unavailable();
        if (!response.includes('\0')) return;
        resolve(response.slice(0, response.indexOf('\0')));
        socket.destroy();
      });
    });
  }
}
