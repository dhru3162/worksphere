# JWT & Passport Architecture Reference

This document details the configuration and implementation of Passport.js strategies and JWT validation for WorkSphere's NestJS ESM modular monolith backend.

---

## 1. Token Structure & Payloads

### Access Token (Stateless)
- **Lifetime**: 15 minutes
- **Purpose**: Authenticates standard API requests via `Authorization: Bearer <token>`
- **Payload**:
  ```typescript
  export interface JwtAccessPayload {
    sub: string;            // User ID
    email: string;          // User Email
    roles: string[];        // Cached roles (e.g. ['ADMIN', 'MEMBER'])
    permissions: string[];  // Cached capability keys
    sessionId: string;      // Current session ID
  }
  ```

### Refresh Token (Stateful / Linked to Session)
- **Lifetime**: 7 days
- **Purpose**: Exchanged for a fresh token pair
- **Payload**:
  ```typescript
  export interface JwtRefreshPayload {
    sub: string;            // User ID
    sessionId: string;      // PostgreSQL Session ID
    tokenVersion?: number;  // Optional sequence counter
  }
  ```

---

## 2. Refresh Token Cookie Extractor

To read refresh tokens from HttpOnly cookies in Passport:

```typescript
import { Request } from 'express';

export const cookieExtractor = (req: Request): string | null => {
  if (req && req.cookies) {
    return req.cookies['refresh_token'] ?? null;
  }
  return null;
};
```

---

## 3. JWT Refresh Strategy

```typescript
// Proposed: apps/api/src/modules/auth/strategies/jwt-refresh.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { cookieExtractor } from './extractors/cookie.extractor.js';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        cookieExtractor,
        ExtractJwt.fromAuthHeaderAsBearerToken(), // fallback for mobile / non-browser clients
      ]),
      secretOrKey: configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: { sub: string; sessionId: string }) {
    const rawRefreshToken = cookieExtractor(req) ?? ExtractJwt.fromAuthHeaderAsBearerToken()(req);

    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    return {
      userId: payload.sub,
      sessionId: payload.sessionId,
      refreshToken: rawRefreshToken,
    };
  }
}
```

---

## 4. Global Guard Registration

In `app.module.ts`, register `JwtAuthGuard` as a global guard. Combined with the `@Public()` decorator, every endpoint is protected unless explicitly marked public:

```typescript
// apps/api/src/app.module.ts
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';

@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
```
