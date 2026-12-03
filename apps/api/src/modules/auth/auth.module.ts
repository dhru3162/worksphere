import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from '../../common/services/password.service.js';
import { TokenService } from '../../common/services/token.service.js';
import { EmailService } from '../../common/services/email.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { OAuth2Client } from 'google-auth-library';
import { GoogleAuthController } from './google-auth.controller.js';
import { GitHubAuthController } from './github-auth.controller.js';
import { GitHubAuthService } from './github-auth.service.js';
import { OAuthStateService } from './oauth-state.service.js';
import { getGoogleCallbackUrl } from './google-auth-config.util.js';
import {
  GoogleAuthService,
  GOOGLE_OAUTH_CLIENT,
} from './google-auth.service.js';

@Module({
  imports: [
    StorageModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: (configService.get<string>('JWT_ACCESS_EXPIRES_IN') ??
            '15m') as any,
        },
      }),
    }),
  ],
  controllers: [AuthController, GoogleAuthController, GitHubAuthController],
  providers: [
    AuthService,
    PasswordService,
    TokenService,
    EmailService,
    JwtStrategy,
    GoogleAuthService,
    GitHubAuthService,
    OAuthStateService,
    {
      provide: GOOGLE_OAUTH_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new OAuth2Client({
          clientId: config.get<string>('GOOGLE_CLIENT_ID'),
          clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET'),
          // One callback value for both authorization and code exchange.
          // Keep the old variable as a fallback for existing deployments.
          redirectUri: getGoogleCallbackUrl(config),
          transporterOptions: { timeout: 10000, retry: false },
        }),
    },
  ],
  exports: [
    AuthService,
    PasswordService,
    TokenService,
    EmailService,
    JwtStrategy,
    PassportModule,
  ],
})
export class AuthModule {}
