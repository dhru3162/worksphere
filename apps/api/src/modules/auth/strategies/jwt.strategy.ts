import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../database/prisma/prisma.service.js';
import { AuthenticatedUser } from '../../../common/interfaces/authenticated-user.interface.js';

interface JwtPayload {
  sub: string;
  sid?: string;
  type?: string;
  tokenVersion: number;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (payload.type && payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }
    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new UnauthorizedException('Invalid token subject');
    }
    if (
      payload.sid !== undefined &&
      (typeof payload.sid !== 'string' ||
        !payload.sid ||
        !Number.isFinite(payload.exp) ||
        (payload.exp ?? 0) <= Date.now() / 1000)
    ) {
      throw new UnauthorizedException('Invalid or expired session token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        sessions: {
          where: {
            id: payload.sid ?? '',
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
          take: 1,
        },
        tokenVersion: true,
        isActive: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Your account has been deactivated.');
    }

    if (payload.tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException(
        'Access token has been invalidated. Please log in again.',
      );
    }
    if (payload.sid && !user.sessions.length) {
      throw new UnauthorizedException('Session is inactive');
    }

    return {
      id: user.id,
      sessionId: payload.sid,
      email: user.email,
      name: user.name,
      roles: [],
      permissions: [],
    };
  }
}
