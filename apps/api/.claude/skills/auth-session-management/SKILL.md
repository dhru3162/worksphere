---
name: auth-session-management
description: Comprehensive architecture, security, and implementation guide for Authentication and Multi-Device Session Management in WorkSphere. Covers NestJS Modular Monolith auth workflows, Passport.js, JWT access tokens, refresh token rotation, argon2 password & token hashing, PostgreSQL/Prisma persistent sessions, revocation, HttpOnly cookies, CSRF defenses, RBAC integration, and Swagger documentation.
license: MIT
metadata:
  author: worksphere
  version: "1.0.0"
---

# Authentication & Session Management Skill

This skill governs the design, implementation, and security standards for user authentication, password management, and multi-device session tracking within WorkSphere's NestJS Modular Monolith backend (`apps/api`).

---

## 1. Status & Implementation Matrix

To ensure architectural integrity, distinguish clearly between implemented infrastructure and planned domain components:

| Component | Status | Location / Artifact |
| :--- | :--- | :--- |
| **`@Public()` Decorator** | **Implemented** | `apps/api/src/common/decorators/public.decorator.ts` |
| **`@CurrentUser()` Decorator** | **Implemented** | `apps/api/src/common/decorators/current-user.decorator.ts` |
| **`@Roles()` Decorator** | **Implemented** | `apps/api/src/common/decorators/roles.decorator.ts` |
| **`@Permissions()` Decorator** | **Implemented** | `apps/api/src/common/decorators/permissions.decorator.ts` |
| **`AuthenticatedUser` Interface** | **Implemented** | `apps/api/src/common/interfaces/authenticated-user.interface.ts` |
| **User Model with `passwordHash`**| **Implemented** | `apps/api/prisma/schema.prisma` (`User` model) |
| **Swagger Bearer Auth Setup** | **Implemented** | `apps/api/src/main.ts` (`DocumentBuilder.addBearerAuth()`) |
| **Password Hashing (Argon2id)** | **Implemented** | `apps/api/src/common/services/password.service.ts` |
| **Registration & Login Endpoints**| **Implemented** | `apps/api/src/modules/auth/auth.controller.ts` & `auth.service.ts` |
| **JWT Access-Token Generation** | **Implemented** | `apps/api/src/modules/auth/auth.module.ts` (`JwtModule.registerAsync`) |
| **`AuthSession` Prisma Model** | **Schema Defined** | `apps/api/prisma/schema.prisma` (migration pending) |
| **Passport Strategies & Guards** | *Planned* | `apps/api/src/modules/auth/strategies/` & `guards/` |
| **Roles & Permissions Guards** | *Planned* | `apps/api/src/common/guards/roles.guard.ts`, `permissions.guard.ts` |

---

## 2. Authentication Architecture

WorkSphere adopts a **hybrid stateless/stateful token architecture**:

```text
┌──────────────┐                  ┌───────────────────────────────────────────┐
│              │ ── Login ──────> │ AuthController -> AuthService             │
│              │                  │ - Verify password with Argon2             │
│              │                  │ - Create Session in PostgreSQL (Prisma)   │
│              │ <── Set Tokens ─ │ - Issue:                                  │
│              │                  │   * Access Token (JWT, 15m, in memory)    │
│    Client    │                  │   * Refresh Token (JWT, 7d, HttpOnly)     │
│ (apps/web)   │                  └───────────────────────────────────────────┘
│              │
│              │ ── Request ────> ┌───────────────────────────────────────────┐
│              │    (Bearer JWT)  │ JwtAuthGuard -> JwtStrategy               │
│              │                  │ - Stateless signature verification        │
│              │                  │ - Sets request.user (AuthenticatedUser)   │
│              │                  └───────────────────────────────────────────┘
│              │
│              │ ── Refresh ────> ┌───────────────────────────────────────────┐
│              │    (Cookie/Body) │ AuthService.refreshToken()                │
│              │                  │ - Hash token & verify against Session     │
│              │                  │ - Rotate token pair; update Session hash  │
│              │                  │ - Detect reuse -> Revoke session on breach│
└──────────────┘                  └───────────────────────────────────────────┘
```

1. **Access Tokens**: Short-lived (15 minutes), stateless JWTs sent via the `Authorization: Bearer <token>` header for high-throughput, low-latency API verification without database lookups.
2. **Refresh Tokens**: Long-lived (7 days), rotatable JWTs stored in secure, `HttpOnly`, `SameSite=Lax` cookies, mapped to a persistent `Session` in PostgreSQL.
3. **Persistent Sessions**: Enables multi-device session management, immediate revocation, remote logout, and token reuse anomaly detection.

---

## 3. JWT Access Token Architecture & Implementation

### 3.1 JWT Structure & Claims
WorkSphere access tokens are signed using HMAC-SHA256 (`HS256`) and follow the JSON Web Token (RFC 7519) standard:

```typescript
export interface JwtAccessPayload {
  sub: string;            // Subject claim: Unique User ID (e.g. CUID v2 'cmwoz4yul0000lwcb4t80ondp')
  iat?: number;           // Issued At timestamp (Unix epoch in seconds)
  exp?: number;           // Expiration timestamp (Unix epoch in seconds)
}
```

- **`sub` (Subject)**: Canonical identifier mapping directly to `User.id` in PostgreSQL.
- **`iat` & `exp`**: Automatically attached by `@nestjs/jwt` during signing.

### 3.2 Secret Management
- **Environment Key**: `JWT_ACCESS_SECRET`.
- **Loading Mechanism**: Injected asynchronously into `JwtModule` using NestJS `ConfigService.getOrThrow<string>('JWT_ACCESS_SECRET')`. If the secret is missing at application startup, initialization halts immediately to prevent running with insecure defaults.
- **Security Rule**: The secret key must be high-entropy (256-bit+ cryptographically random string), stored strictly in `.env`, and never committed to source control or logged.

### 3.3 Token Expiration
- **Lifetime**: **15 minutes** (`expiresIn: '15m'`, returning `expiresIn: 900` seconds to the client).
- **Security Rationale**: A short expiration period limits the window of vulnerability if a Bearer token is intercepted via network monitoring or client memory inspection.

### 3.4 Module Configuration (`AuthModule`)
```typescript
// apps/api/src/modules/auth/auth.module.ts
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
})
```

### 3.5 Token Generation in `AuthService.login()`
```typescript
// apps/api/src/modules/auth/auth.service.ts
const accessToken = await this.jwtService.signAsync({
  sub: user.id,
});
```

### 3.6 Login Response Structure
Upon successful credential validation and token generation, the API returns:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "cmwoz4yul0000lwcb4t80ondp",
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

When intercepted by the global `ResponseInterceptor`, the complete HTTP response envelope is:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "user": {
      "id": "cmwoz4yul0000lwcb4t80ondp",
      "name": "John Doe",
      "email": "john@example.com"
    }
  },
  "timestamp": "2026-11-20T18:30:00.000Z",
  "path": "/api/v1/auth/login",
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}
```

---

## 4. Persistent Multi-Device Sessions (PostgreSQL & Prisma)

To support multiple active devices per user (laptops, mobile phones, tablets) and allow immediate session invalidation, sessions are stored in PostgreSQL using Prisma.

### Proposed Prisma Schema Addition

```prisma
// apps/api/prisma/schema.prisma

model Session {
  id               String   @id @default(cuid())
  userId           String
  refreshTokenHash String   @unique // Hashed refresh token
  userAgent        String?          // Browser / Device identifier
  ipAddress        String?          // Client IP address
  deviceType       String?          // e.g. "Desktop", "Mobile", "Tablet"
  isRevoked        Boolean  @default(false)
  expiresAt        DateTime
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([isRevoked])
  @@index([expiresAt])
}
```

*Note: Add `sessions Session[]` relation to the existing `User` model.*

---

## 4. Password & Token Hashing with Argon2

WorkSphere mandates **Argon2id** (the winner of the Password Hashing Competition) for all credential and token hashing:

```typescript
// Proposed implementation: apps/api/src/modules/auth/services/password.service.ts
import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

@Injectable()
export class PasswordService {
  async hash(value: string): Promise<string> {
    return argon2.hash(value, {
      type: argon2.argon2id,
      memoryCost: 65536, // 64 MB
      timeCost: 3,
      parallelism: 4,
    });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}
```

### Refresh Token Hashing
- **Never store plain refresh tokens in the database**.
- When generating a refresh token, generate a cryptographically random token or signed JWT, hash it using Argon2 (or SHA-256 for fast indexed lookups), and store the hash in `Session.refreshTokenHash`.

---

## 5. Refresh Token Rotation (RTR) & Reuse Detection

Every refresh operation implements **Refresh Token Rotation (RTR)**:

1. Client sends existing refresh token.
2. Server verifies token signature and checks database session.
3. If session is valid and token matches:
   - Generate a **new access token** and **new refresh token**.
   - Hash new refresh token and update `Session.refreshTokenHash` and `Session.updatedAt`.
   - Return new tokens to client.
4. **Token Reuse Detection (Theft Detection)**:
   - If an expired, already-rotated, or revoked token is received, the server flags this as potential token theft.
   - **Action**: Immediately set `isRevoked: true` on that session (or revoke all active sessions for that user) and return HTTP `401 Unauthorized`.

---

## 6. Passport Integration, Strategies & Guards

### JWT Access Strategy

```typescript
// Proposed: apps/api/src/modules/auth/strategies/jwt-access.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedUser } from '../../../common/interfaces/authenticated-user.interface.js';

interface JwtPayload {
  sub: string;
  email: string;
  roles?: string[];
  permissions?: string[];
}

@Injectable()
export class JwtAccessStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (!payload.sub || !payload.email) {
      throw new UnauthorizedException('Invalid token payload');
    }

    return {
      id: payload.sub,
      email: payload.email,
      roles: payload.roles ?? [],
      permissions: payload.permissions ?? [],
    };
  }
}
```

### Global `JwtAuthGuard` with `@Public()` Bypass

Register `JwtAuthGuard` globally so all endpoints require authentication by default unless marked with `@Public()`:

```typescript
// Proposed: apps/api/src/common/guards/jwt-auth.guard.ts
import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }
}
```

---

## 7. Decorator Integration

### 1. `@Public()`
Marks an endpoint as exempt from `JwtAuthGuard`:
```typescript
@Public()
@Post('login')
async login(@Body() loginDto: LoginDto) { ... }
```

### 2. `@CurrentUser()`
Extracts the decoded `AuthenticatedUser` (or a specific field) injected into `request.user` by `JwtAccessStrategy`:
```typescript
@Get('me')
async getProfile(@CurrentUser() user: AuthenticatedUser) {
  return user;
}

@Get('user-id')
async getUserId(@CurrentUser('id') userId: string) {
  return { userId };
}
```

### 3. `@Roles()` & `@Permissions()`
Enforces RBAC on authenticated routes:
```typescript
@Roles('ADMIN', 'OWNER')
@Delete('workspace/:id')
async deleteWorkspace(@Param('id') id: string) { ... }
```

---

## 8. Secure HttpOnly Cookies & CSRF Protection

For web clients (`apps/web`), storing refresh tokens in **HttpOnly Cookies** prevents token exfiltration via Cross-Site Scripting (XSS).

### Cookie Configuration Options
```typescript
const REFRESH_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production', // HTTPS only in prod
  sameSite: 'lax',                               // Protection against CSRF
  path: '/api/v1/auth',                          // Scoped only to auth endpoints
  maxAge: 7 * 24 * 60 * 60 * 1000,               // 7 days
};
```

### CSRF Mitigation Strategy
1. **SameSite=Lax / Strict**: Prevents browsers from sending cookies on third-party cross-site requests.
2. **Restricted Cookie Path**: Limiting `path: '/api/v1/auth'` ensures the browser never sends the refresh cookie during standard GET/POST API calls.
3. **Custom Header Verification**: All state-mutating requests (e.g. `POST /api/v1/auth/refresh`) should require a custom header (e.g., `X-Requested-With: XMLHttpRequest` or an anti-CSRF token) which cannot be forged cross-origin without CORS preflight authorization.

---

## 9. Session Revocation & Logout Workflows

The session lifecycle provides four distinct revocation mechanisms:

1. **Single Session Logout (`POST /api/v1/auth/logout`)**:
   - Invalidate the current session: `prisma.session.update({ where: { id: currentSessionId }, data: { isRevoked: true } })`.
   - Clear the refresh token cookie.
2. **Revoke Specific Device Session (`DELETE /api/v1/auth/sessions/:sessionId`)**:
   - Allows users to remotely terminate sessions on lost devices from a security settings screen.
3. **Revoke All Other Sessions (`POST /api/v1/auth/sessions/revoke-others`)**:
   - Invalidate all sessions belonging to the user except the current `sessionId`.
4. **Emergency Account Revocation (`POST /api/v1/auth/sessions/revoke-all`)**:
   - Invalidate all active sessions for a user (triggered automatically on password reset or suspected account compromise).

---

## 10. Swagger OpenAPI Documentation

Document all authentication endpoints with standard OpenAPI decorators:

```typescript
@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Authenticate user and initialize session' })
  @ApiResponse({ status: 200, description: 'Authentication successful', type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid email or password' })
  async login(@Body() dto: LoginDto) { ... }

  @ApiBearerAuth()
  @Get('sessions')
  @ApiOperation({ summary: 'List all active multi-device sessions for current user' })
  @ApiResponse({ status: 200, description: 'List of active sessions', type: [SessionResponseDto] })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getSessions(@CurrentUser('id') userId: string) { ... }
}
```

---

## 11. Implementation Checklist for New Auth Features

When implementing the planned authentication module:
1. **Prisma Migration**:
   - Add the `Session` model to `apps/api/prisma/schema.prisma`.
   - Run forward migration: `pnpm exec prisma migrate dev --name add_sessions`.
2. **Install Required Runtime Dependencies** (in `apps/api`):
   - `passport`, `passport-jwt`, `@nestjs/passport`, `@nestjs/jwt`, `argon2`, `cookie-parser`.
3. **Create Module & Services**:
   - Create `apps/api/src/modules/auth/` (`auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `session.service.ts`).
   - Use strict native ESM relative imports (`.js`).
4. **Implement Strategies & Guards**:
   - Add `JwtAccessStrategy`, `JwtRefreshStrategy`, and `JwtAuthGuard`.
   - Register `JwtAuthGuard` as a global provider `{ provide: APP_GUARD, useClass: JwtAuthGuard }`.
5. **Cookie Parser**:
   - Register `cookieParser()` middleware in `apps/api/src/main.ts`.
6. **Verify Compilation**:
   - Run `pnpm check-types` and `pnpm lint`.
