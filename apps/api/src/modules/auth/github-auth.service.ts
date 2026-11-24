import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { AuthService } from './auth.service.js';
import { OAuthStateService } from './oauth-state.service.js';
import { OAuthFlowError, type OAuthIntent } from './oauth.types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

@Injectable()
export class GitHubAuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly states: OAuthStateService,
    private readonly auth: AuthService,
  ) {}

  private isEnabled(): boolean {
    return (
      this.config.get<string>('GITHUB_AUTH_ENABLED') === 'true' &&
      Boolean(this.config.get<string>('GITHUB_CLIENT_ID')?.trim()) &&
      Boolean(this.config.get<string>('GITHUB_CLIENT_SECRET')?.trim()) &&
      Boolean(this.config.get<string>('GITHUB_REDIRECT_URI')?.trim())
    );
  }

  async start(intent: OAuthIntent) {
    if (!this.isEnabled())
      return this.states.failure('github_disabled', intent);
    const { cookie, payload } = await this.states.create('github', intent);
    const url = new URL('https://github.com/login/oauth/authorize');
    url.search = new URLSearchParams({
      client_id: this.config.getOrThrow<string>('GITHUB_CLIENT_ID'),
      redirect_uri: this.config.getOrThrow<string>('GITHUB_REDIRECT_URI'),
      scope: 'read:user user:email',
      state: payload.state,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256')
        .update(payload.verifier)
        .digest('base64url'),
    }).toString();
    return { cookie, redirectUrl: url.toString() };
  }

  private async requestJson(
    url: string,
    options: RequestInit,
  ): Promise<unknown> {
    const response = await fetch(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new OAuthFlowError('github_failed');
    return response.json() as Promise<unknown>;
  }

  private async primaryEmail(headers: Record<string, string>): Promise<string> {
    // Follow bounded pagination rather than relying on a possibly private /user.email.
    for (let page = 1; page <= 10; page++) {
      const emails = await this.requestJson(
        `https://api.github.com/user/emails?per_page=100&page=${page}`,
        { headers },
      );
      if (!Array.isArray(emails)) break;
      for (const value of emails) {
        if (
          isRecord(value) &&
          value.primary === true &&
          value.verified === true &&
          typeof value.email === 'string' &&
          value.email.length <= 254 &&
          value.email.includes('@')
        ) {
          return value.email.trim().toLowerCase();
        }
      }
      if (emails.length < 100) break;
    }
    throw new OAuthFlowError('github_failed');
  }

  async complete(
    rawCookie: unknown,
    rawState: unknown,
    rawCode: unknown,
    rawError: unknown,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<{ redirectUrl: string; refreshToken?: string }> {
    let intent: OAuthIntent = 'login';
    try {
      if (!this.isEnabled()) throw new OAuthFlowError('github_disabled');
      const state = await this.states.verify('github', rawCookie, rawState);
      intent = state.intent;
      if (rawError === 'access_denied')
        throw new OAuthFlowError('github_cancelled');
      if (
        rawError !== undefined ||
        typeof rawCode !== 'string' ||
        !rawCode ||
        rawCode.length > 4096
      ) {
        throw new OAuthFlowError('github_failed');
      }
      const token = await this.requestJson(
        'https://github.com/login/oauth/access_token',
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            client_id: this.config.getOrThrow<string>('GITHUB_CLIENT_ID'),
            client_secret: this.config.getOrThrow<string>(
              'GITHUB_CLIENT_SECRET',
            ),
            redirect_uri: this.config.getOrThrow<string>('GITHUB_REDIRECT_URI'),
            code: rawCode,
            code_verifier: state.verifier,
          }),
        },
      );
      if (
        !isRecord(token) ||
        typeof token.access_token !== 'string' ||
        !token.access_token ||
        typeof token.token_type !== 'string' ||
        token.token_type.toLowerCase() !== 'bearer' ||
        'error' in token
      ) {
        throw new OAuthFlowError('github_failed');
      }
      const headers = {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.access_token}`,
        'User-Agent': 'WorkSphere',
        'X-GitHub-Api-Version': '2022-11-28',
      };
      const [profile, email] = await Promise.all([
        this.requestJson('https://api.github.com/user', { headers }),
        this.primaryEmail(headers),
      ]);
      if (
        !isRecord(profile) ||
        typeof profile.id !== 'number' ||
        !Number.isSafeInteger(profile.id) ||
        profile.id <= 0
      ) {
        throw new OAuthFlowError('github_failed');
      }
      const name =
        typeof profile.name === 'string' && profile.name.trim()
          ? profile.name.trim()
          : typeof profile.login === 'string'
            ? profile.login
            : 'WorkSphere member';
      const result = await this.auth.authenticateOAuth(
        'github',
        {
          subject: String(profile.id),
          email,
          name: name.slice(0, 80),
        },
        intent,
        userAgent,
        ipAddress,
      );
      return {
        redirectUrl: this.states.frontendUrl('/auth/callback?provider=github'),
        refreshToken: result.refreshToken,
      };
    } catch (error: unknown) {
      return this.states.failure(
        error instanceof OAuthFlowError ? error.code : 'github_failed',
        intent,
      );
    }
  }
}
