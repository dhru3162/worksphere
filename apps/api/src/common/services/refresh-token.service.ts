import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';

@Injectable()
export class RefreshTokenService {
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
