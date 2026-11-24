import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  OAuthFlowError,
  type OAuthProvider,
  type OAuthIntent,
  type OAuthErrorCode,
} from './oauth.types.js';

interface OAuthState {
  type: 'oauth-state';
  purpose: string;
  state: string;
  nonce: string;
  verifier: string;
  intent: OAuthIntent;
}

@Injectable()
export class OAuthStateService {
  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {}

  frontendUrl(path: string): string {
    const origin = new URL(
      this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000',
    );
    if (
      !['http:', 'https:'].includes(origin.protocol) ||
      (this.config.get<string>('NODE_ENV') === 'production' &&
        origin.protocol !== 'https:')
    ) {
      throw new Error(
        'FRONTEND_URL must be HTTP(S), with HTTPS in production.',
      );
    }
    return new URL(path, origin.origin).toString();
  }

  failure(code: OAuthErrorCode, intent: OAuthIntent) {
    return {
      redirectUrl: this.frontendUrl(
        `${intent === 'signup' ? '/register' : '/login'}?authError=${code}`,
      ),
    };
  }

  async create(provider: OAuthProvider, intent: OAuthIntent) {
    const payload: OAuthState = {
      type: 'oauth-state',
      purpose: `${provider}-oauth`,
      intent,
      state: randomBytes(32).toString('base64url'),
      nonce: randomBytes(32).toString('base64url'),
      verifier: randomBytes(32).toString('base64url'),
    };
    const cookie = await this.jwt.signAsync(payload, {
      expiresIn: '5m',
      audience: `worksphere:${provider}-oauth`,
      algorithm: 'HS256',
    });
    return { cookie, payload };
  }

  async verify(
    provider: OAuthProvider,
    rawCookie: unknown,
    rawState: unknown,
  ): Promise<OAuthState> {
    try {
      if (
        typeof rawCookie !== 'string' ||
        rawCookie.length > 4096 ||
        typeof rawState !== 'string' ||
        rawState.length > 256
      )
        throw new Error('Invalid state');
      const payload = await this.jwt.verifyAsync<OAuthState>(rawCookie, {
        audience: `worksphere:${provider}-oauth`,
        algorithms: ['HS256'],
      });
      if (
        payload.type !== 'oauth-state' ||
        payload.purpose !== `${provider}-oauth` ||
        !['login', 'signup'].includes(payload.intent) ||
        typeof payload.state !== 'string' ||
        typeof payload.verifier !== 'string' ||
        typeof payload.nonce !== 'string' ||
        !this.equalSecret(payload.state, rawState)
      )
        throw new Error('Invalid state');
      return payload;
    } catch {
      throw new OAuthFlowError(`${provider}_failed`);
    }
  }

  equalSecret(left: string, right: string): boolean {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
