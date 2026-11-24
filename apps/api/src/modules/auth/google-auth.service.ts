import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { CodeChallengeMethod, type OAuth2Client } from 'google-auth-library';
import { AuthService } from './auth.service.js';
import { OAuthStateService } from './oauth-state.service.js';
import { OAuthFlowError, type OAuthIntent } from './oauth.types.js';
import { getGoogleCallbackUrl } from './google-auth-config.util.js';

export const GOOGLE_OAUTH_CLIENT = Symbol('GOOGLE_OAUTH_CLIENT');

@Injectable()
export class GoogleAuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly states: OAuthStateService,
    private readonly auth: AuthService,
    @Inject(GOOGLE_OAUTH_CLIENT) private readonly client: OAuth2Client,
  ) {}

  private isEnabled(): boolean {
    return (
      this.config.get<string>('GOOGLE_AUTH_ENABLED') === 'true' &&
      Boolean(this.config.get<string>('GOOGLE_CLIENT_ID')?.trim()) &&
      Boolean(this.config.get<string>('GOOGLE_CLIENT_SECRET')?.trim()) &&
      Boolean(getGoogleCallbackUrl(this.config))
    );
  }

  async start(intent: OAuthIntent) {
    if (!this.isEnabled())
      return this.states.failure('google_disabled', intent);
    const { cookie, payload } = await this.states.create('google', intent);
    const url = new URL(
      this.client.generateAuthUrl({
        scope: ['openid', 'email', 'profile'],
        access_type: 'online',
        prompt: 'select_account',
        state: payload.state,
        code_challenge_method: CodeChallengeMethod.S256,
        code_challenge: createHash('sha256')
          .update(payload.verifier)
          .digest('base64url'),
      }),
    );
    url.searchParams.set('nonce', payload.nonce);
    return { redirectUrl: url.toString(), cookie };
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
      if (!this.isEnabled()) throw new OAuthFlowError('google_disabled');
      const state = await this.states.verify('google', rawCookie, rawState);
      intent = state.intent;
      if (rawError === 'access_denied')
        throw new OAuthFlowError('google_cancelled');
      if (
        rawError !== undefined ||
        typeof rawCode !== 'string' ||
        !rawCode ||
        rawCode.length > 4096
      ) {
        throw new OAuthFlowError('google_failed');
      }
      const { tokens } = await this.client.getToken({
        code: rawCode,
        codeVerifier: state.verifier,
      });
      if (!tokens.id_token) throw new OAuthFlowError('google_failed');
      const ticket = await this.client.verifyIdToken({
        idToken: tokens.id_token,
        audience: this.config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      });
      const profile = ticket.getPayload();
      const nonce = profile && 'nonce' in profile ? profile.nonce : undefined;
      if (
        !profile?.sub ||
        !profile.email ||
        profile.email_verified !== true ||
        typeof nonce !== 'string' ||
        !this.states.equalSecret(nonce, state.nonce)
      ) {
        throw new OAuthFlowError('google_failed');
      }
      const result = await this.auth.authenticateGoogle(
        {
          subject: profile.sub,
          email: profile.email.trim().toLowerCase(),
          name: (
            profile.name?.trim() ||
            profile.email.split('@')[0] ||
            'WorkSphere member'
          ).slice(0, 80),
        },
        intent,
        userAgent,
        ipAddress,
      );
      return {
        redirectUrl: this.states.frontendUrl('/auth/callback?provider=google'),
        refreshToken: result.refreshToken,
      };
    } catch (error: unknown) {
      // Provider codes/tokens stay server-side, including on failure.
      return this.states.failure(
        error instanceof OAuthFlowError ? error.code : 'google_failed',
        intent,
      );
    }
  }
}
