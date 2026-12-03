import { Injectable, Logger } from '@nestjs/common';
import { StorageService } from './storage.service.js';

const AVATAR_URL_TTL_SECONDS = 86_400; // 24 hours

/**
 * Turns a stored avatar reference into a directly loadable (signed) URL, so
 * clients never need a proxy endpoint to display avatars.
 */
@Injectable()
export class AvatarUrlService {
  private readonly logger = new Logger(AvatarUrlService.name);

  constructor(private readonly storage: StorageService) {}

  extractKey(urlOrKey: string | null | undefined): string | null {
    if (!urlOrKey) return null;
    if (urlOrKey.startsWith('s3://')) {
      return urlOrKey.replace(/^s3:\/\/[^/]+\//, '');
    }
    if (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://')) {
      try {
        const parts = new URL(urlOrKey).pathname.split('/').filter(Boolean);
        if (parts[0] === this.storage.getBucketName()) {
          return parts.slice(1).join('/');
        }
        return parts.join('/');
      } catch {
        return urlOrKey;
      }
    }
    return urlOrKey;
  }

  /** Signed URL for the stored avatar, or the stored value if signing fails. */
  async resolve(avatarUrl: string | null | undefined): Promise<string | null> {
    if (!avatarUrl) return null;

    const key = this.extractKey(avatarUrl);
    if (!key) return avatarUrl;

    try {
      return await this.storage.getSignedFileUrl(key, AVATAR_URL_TTL_SECONDS);
    } catch (error) {
      this.logger.warn(
        `Failed to sign avatar URL for key ${key}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return avatarUrl;
    }
  }
}
