import { AvatarUrlService } from '../../infrastructure/storage/avatar-url.service.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { PasswordService } from '../../common/services/password.service.js';
import { TokenService } from '../../common/services/token.service.js';
import { EmailService } from '../../common/services/email.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import {
  OAuthFlowError,
  type OAuthIntent,
  type VerifiedOAuthProfile,
  type OAuthProvider,
} from './oauth.types.js';

interface SessionUser {
  id: string;
  name: string;
  email: string;
  tokenVersion: number;
  avatarUrl: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly emailService: EmailService,
    private readonly avatars: AvatarUrlService,
  ) {}

  async register(registerDto: RegisterDto) {
    const name = registerDto.name.trim();
    const email = registerDto.email.trim().toLowerCase();
    const { password } = registerDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered.');
    }

    const passwordHash = await this.passwordService.hashPassword(password);

    try {
      const user = await this.prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      });

      return user;
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered.');
      }

      throw error;
    }
  }

  async login(loginDto: LoginDto, userAgent?: string, ipAddress?: string) {
    const email = loginDto.email.trim().toLowerCase();
    const { password } = loginDto;

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        tokenVersion: true,
        isActive: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const isPasswordValid = await this.passwordService.verifyPassword(
      password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    return this.createSession(user, userAgent, ipAddress);
  }

  async authenticateGoogle(
    profile: VerifiedOAuthProfile,
    intent: OAuthIntent,
    userAgent?: string,
    ipAddress?: string,
  ) {
    return this.authenticateOAuth(
      'google',
      profile,
      intent,
      userAgent,
      ipAddress,
    );
  }

  async authenticateOAuth(
    provider: OAuthProvider,
    profile: VerifiedOAuthProfile,
    intent: OAuthIntent,
    userAgent?: string,
    ipAddress?: string,
  ) {
    const identityWhere =
      provider === 'google'
        ? { googleId: profile.subject }
        : { githubId: profile.subject };
    const select = {
      id: true,
      name: true,
      email: true,
      tokenVersion: true,
      isActive: true,
      avatarUrl: true,
    } as const;
    let user = await this.prisma.user.findUnique({
      where: identityWhere,
      select,
    });
    if (!user) {
      const existing = await this.prisma.user.findUnique({
        where: { email: profile.email },
        select: { id: true },
      });
      if (existing) throw new OAuthFlowError(`${provider}_account_exists`);
      if (intent !== 'signup')
        throw new OAuthFlowError(`${provider}_signup_required`);

      // Provider accounts get no known local password. Recovery can set one later.
      const passwordHash = await this.passwordService.hashPassword(
        randomBytes(48).toString('base64url'),
      );
      try {
        user = await this.prisma.user.create({
          data: {
            name: profile.name,
            email: profile.email,
            ...identityWhere,
            passwordHash,
          },
          select,
        });
      } catch (error: unknown) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'P2002'
        ) {
          // A concurrent request may have created this same provider identity.
          user = await this.prisma.user.findUnique({
            where: identityWhere,
            select,
          });
          if (!user) throw new OAuthFlowError(`${provider}_account_exists`);
        } else {
          throw error;
        }
      }
    }
    if (!user.isActive) throw new OAuthFlowError('account_inactive');
    return this.createSession(user, userAgent, ipAddress);
  }

  private async createSession(
    user: SessionUser,
    userAgent?: string,
    ipAddress?: string,
  ) {
    // Initialize session ID and calculate 7-day expiration
    const sessionId = randomUUID();
    const refreshToken = await this.tokenService.generateRefreshToken(
      user.id,
      sessionId,
    );
    const refreshTokenHash = this.tokenService.hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Persist session with hashed refresh token
    await this.prisma.authSession.create({
      data: {
        id: sessionId,
        userId: user.id,
        refreshTokenHash,
        expiresAt,
        userAgent: userAgent ?? null,
        ipAddress: ipAddress ?? null,
        lastUsedAt: new Date(),
      },
    });

    // Generate stateless access token
    const accessToken = await this.tokenService.generateAccessToken(
      user.id,
      user.tokenVersion,
      sessionId,
    );

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: await this.avatars.resolve(user.avatarUrl),
      },
    };
  }

  async refresh(rawRefreshToken?: string) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    let payload;
    try {
      payload = await this.tokenService.verifyRefreshToken(rawRefreshToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh' || !payload.sid || !payload.sub) {
      throw new UnauthorizedException('Invalid refresh token structure');
    }

    const presentedHash = this.tokenService.hashToken(rawRefreshToken);

    const session = await this.prisma.authSession.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            tokenVersion: true,
            isActive: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException(
        'Session not found. Please log in again.',
      );
    }

    if (session.revokedAt) {
      throw new UnauthorizedException('Session has been revoked.');
    }

    if (session.expiresAt <= new Date()) {
      throw new UnauthorizedException(
        'Session has expired. Please log in again.',
      );
    }

    if (!session.user.isActive) {
      throw new UnauthorizedException('Your account has been deactivated.');
    }

    if (session.userId !== payload.sub) {
      // Session ownership mismatch
      await this.prisma.authSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Session verification failed.');
    }

    // Refresh Token Reuse Detection with Concurrency Grace Window
    if (session.refreshTokenHash !== presentedHash) {
      const now = new Date();
      // Allow a 15-second grace window for concurrent requests from the same client
      const isWithinGracePeriod =
        session.lastUsedAt &&
        now.getTime() - session.lastUsedAt.getTime() < 15000;

      if (isWithinGracePeriod) {
        const accessToken = await this.tokenService.generateAccessToken(
          session.userId,
          session.user.tokenVersion,
          session.id,
        );
        return {
          accessToken,
          refreshToken: rawRefreshToken,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: {
            id: session.user.id,
            name: session.user.name,
            email: session.user.email,
            avatarUrl: await this.avatars.resolve(session.user.avatarUrl),
          },
        };
      }

      // An old rotated token was presented outside the grace window - revoke compromised session!
      await this.prisma.authSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected. Session has been revoked for security.',
      );
    }

    // Issue rotated refresh token and new access token
    const newRefreshToken = await this.tokenService.generateRefreshToken(
      session.userId,
      session.id,
    );
    const newHash = this.tokenService.hashToken(newRefreshToken);
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.authSession.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: newHash,
        expiresAt: newExpiresAt,
        lastUsedAt: new Date(),
      },
    });

    const accessToken = await this.tokenService.generateAccessToken(
      session.userId,
      session.user.tokenVersion,
      session.id,
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        avatarUrl: await this.avatars.resolve(session.user.avatarUrl),
      },
    };
  }

  async logout(rawRefreshToken?: string) {
    if (rawRefreshToken) {
      try {
        const payload =
          await this.tokenService.verifyRefreshToken(rawRefreshToken);
        if (payload?.sid) {
          await this.prisma.authSession.updateMany({
            where: { id: payload.sid, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      } catch {
        const hash = this.tokenService.hashToken(rawRefreshToken);
        await this.prisma.authSession.updateMany({
          where: { refreshTokenHash: hash, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }

    return { message: 'Logged out successfully' };
  }

  async logoutAll(userId: string) {
    await this.prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { message: 'All active sessions revoked successfully' };
  }

  async forgotPassword(email: string) {
    const normalizedEmail = email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });

    if (user) {
      const resetToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(resetToken).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

      // Invalidate existing unused tokens for this user
      await this.prisma.passwordResetToken.deleteMany({
        where: { userId: user.id },
      });

      await this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      await this.emailService.sendPasswordResetEmail(user.email, resetToken);
    }

    // Generic safe response to prevent user enumeration
    return {
      message:
        'If an account with that email exists, password reset instructions have been sent.',
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const resetRecord = await this.prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!resetRecord) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    const passwordHash = await this.passwordService.hashPassword(newPassword);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: resetRecord.userId },
        data: {
          passwordHash,
          tokenVersion: {
            increment: 1,
          },
        },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
      // Revoke all active sessions on password reset for complete security
      this.prisma.authSession.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return {
      message:
        'Password has been reset successfully. Please log in with your new password.',
    };
  }
}
