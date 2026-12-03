import { Module } from '@nestjs/common';
import { StorageService } from './storage.service.js';
import { AvatarUrlService } from './avatar-url.service.js';

@Module({
  providers: [StorageService, AvatarUrlService],
  exports: [StorageService, AvatarUrlService],
})
export class StorageModule {}
