import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { fileTypeFromBuffer } from 'file-type';
import { Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { ChatConversationPhoto } from '../../database/mongodb/schemas/chat-conversation-photo.schema.js';

export const conversationPhotoBytes = 5 * 1024 * 1024;
const photoTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

@Injectable()
export class ChatConversationPhotosService implements OnModuleInit {
  constructor(
    @InjectModel(ChatConversationPhoto.name)
    private readonly photos: Model<ChatConversationPhoto>,
  ) {}

  async onModuleInit() {
    await this.photos.createIndexes();
  }

  async versions(workspaceId: string, conversationIds: string[]) {
    if (!conversationIds.length) return new Map<string, string>();
    const rows = await this.photos
      .find({ workspaceId, conversationId: { $in: conversationIds } })
      .select({ conversationId: 1, version: 1, _id: 0 })
      .lean()
      .exec();
    return new Map(
      rows.map(({ conversationId, version }) => [conversationId, version]),
    );
  }

  async get(workspaceId: string, conversationId: string, version: string) {
    const photo = await this.photos
      .findOne({ workspaceId, conversationId, version })
      .select({ image: 1, _id: 0 })
      .exec();
    if (!photo) throw new NotFoundException('Photo not found');
    return photo.image;
  }

  async replace(
    workspaceId: string,
    conversationId: string,
    file?: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) throw new BadRequestException('Choose an image');
    if (file.buffer.length > conversationPhotoBytes) {
      throw new BadRequestException('Choose an image up to 5 MB');
    }
    let image: Buffer;
    try {
      const type = await fileTypeFromBuffer(file.buffer);
      if (!type || !photoTypes.has(type.mime))
        throw new Error('Unsupported photo type');
      image = await sharp(file.buffer, { limitInputPixels: 16_000_000 })
        .rotate()
        .resize(160, 160, { fit: 'cover' })
        .webp({ quality: 76 })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        'Choose a valid JPEG, PNG or WebP image up to 16 megapixels',
      );
    }
    const version = randomUUID();
    await this.photos
      .updateOne(
        { workspaceId, conversationId },
        { $set: { image, version } },
        { upsert: true },
      )
      .exec();
    return version;
  }

  async remove(workspaceId: string, conversationId: string) {
    await this.photos.deleteOne({ workspaceId, conversationId }).exec();
  }
}
