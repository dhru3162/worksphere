# WorkSphere: Authentication & Session Management Architecture

> **Status:** Completed & Audited (Phase 17)  
> **Target Module:** `apps/api/src/modules/auth/`  
> **Last Updated:** 22 November 2026

---

## 1. Overview

### 1.1 What is Authentication?

**Authentication (AuthN)** is the process of verifying that an entity (a user or service) is genuinely who they claim to be. In WorkSphere, authentication proves that the user submitting credentials (email and password, or token) is the verified owner of that user account.

### 1.2 Authentication vs. Authorization

It is vital to distinguish clearly between identity verification and access permissions:

| Dimension       | Authentication (AuthN)                                     | Authorization (AuthZ)                                                     |
| :-------------- | :--------------------------------------------------------- | :------------------------------------------------------------------------ |
| **Question**    | _"Who are you?"_                                           | _"What are you permitted to do?"_                                         |
| **Mechanism**   | Email/password, Argon2 verify, JWT access & refresh tokens | RBAC roles (`OWNER`, `ADMIN`, `MEMBER`, `GUEST`), permission capability keys |
| **Enforcement** | `JwtAuthGuard`, `JwtStrategy`, `Passport`                  | `RolesGuard`, `PermissionsGuard`, workspace membership checks             |
| **Context**     | Injects verified `AuthenticatedUser` into `request.user`   | Validates `request.user` claims against target workspace/project resource |

### 1.3 Why WorkSphere Needs Authentication

WorkSphere is an enterprise-grade, multi-tenant collaboration platform handling sensitive project hierarchies, proprietary task pipelines, team discussions, and internal file attachments. Authentication is foundational to:

1. **Tenant & Data Isolation**: Guarantee that users only see data belonging to workspaces they are members of.
2. **Accountability & Audit Trails**: Accurately attribute every task change, comment, and chat message to a verified user identity.
3. **Multi-Device Mobility**: Allow users to securely stay logged in across laptops, smartphones, and tablets simultaneously, with full control over each active session.
4. **Security Defense**: Protect user credentials and sessions against credential stuffing, brute force, token theft, and cross-site scripting (XSS).

### 1.4 Implementation Status Matrix

| Component                                             | Status          | Location / Implementation Details                                               |
| :---------------------------------------------------- | :-------------- | :------------------------------------------------------------------------------ |
| **`@Public()` Decorator**                             | **Implemented** | `apps/api/src/common/decorators/public.decorator.ts`                            |
| **`@CurrentUser()` Decorator**                        | **Implemented** | `apps/api/src/common/decorators/current-user.decorator.ts`                      |
| **`@Roles()` & `@Permissions()`**                     | **Implemented** | `apps/api/src/common/decorators/roles.decorator.ts`, `permissions.decorator.ts` |
| **`AuthenticatedUser` Interface**                     | **Implemented** | `apps/api/src/common/interfaces/authenticated-user.interface.ts`                |
| **Password Hashing (`PasswordService`)**              | **Implemented** | `apps/api/src/common/services/password.service.ts` (Argon2id)                   |
| **User Registration (`POST /auth/register`)**         | **Implemented** | `apps/api/src/modules/auth/auth.controller.ts` & `auth.service.ts` (min 12 chars)|
| **Registration Validation (`RegisterDto`)**           | **Implemented** | `apps/api/src/modules/auth/dto/register.dto.ts`                                 |
| **Duplicate Email & Safe User Return**                | **Implemented** | Handled via pre-check + Prisma `P2002` conflict; `passwordHash` omitted         |
| **User Login (`POST /auth/login`)**                   | **Implemented** | `apps/api/src/modules/auth/auth.controller.ts` & `auth.service.ts`              |
| **`AuthSession` & `PasswordResetToken` Models**       | **Implemented** | `apps/api/prisma/schema.prisma`                                                 |
| **JWT Access & Refresh Token Rotation**               | **Implemented** | `apps/api/src/common/services/token.service.ts` & `auth.service.ts`             |
| **Token Reuse Anomaly Detection**                     | **Implemented** | Immediate session revocation on hash mismatch during refresh                    |
| **Passport JWT Strategy (`JwtStrategy`)**             | **Implemented** | `apps/api/src/modules/auth/strategies/jwt.strategy.ts`                          |
| **Global JWT Guard (`JwtAuthGuard`)**                 | **Implemented** | `apps/api/src/modules/auth/guards/jwt-auth.guard.ts` (APP_GUARD in `AppModule`)  |
| **Global Roles & Permissions Guards**                 | **Implemented** | `RolesGuard` & `PermissionsGuard` (APP_GUARD in `AppModule`)                     |
| **Contextual Authorization (`AuthorizationService`)** | **Implemented** | `apps/api/src/common/services/authorization.service.ts` (with tenant cross-check)|
| **Session Revocation (`/logout`, `/logout-all`)**     | **Implemented** | Single-session & all-device revocation with cookie clearing                     |
| **Password Reset (`/forgot-password`, `/reset-password`)** | **Implemented** | Secure token hash verification & multi-session invalidation               |
| **Frontend Authentication UI & RBAC**                 | **Implemented** | `apps/web/` with dark/light themes, Sileo notifications, and Demo Simulator    |

---

## 2. Technology Stack

WorkSphere utilizes industry-standard, high-performance libraries integrated into its **Modular Monolith** architecture:

| Library / Tool                      | Role in Authentication & Session System                                                                          |
| :---------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| **NestJS 12+**                      | Application runtime, dependency injection, controllers, guards, and lifecycle hooks (`apps/api`).                |
| **Passport & `@nestjs/passport`**   | Standardized authentication framework abstracting credential and token verification workflows.                   |
| **`@nestjs/jwt` & `passport-jwt`**  | High-performance JWT signing, cryptographic validation, and header/cookie payload extractors.                    |
| **Argon2 (`argon2`)**               | Memory-hard, state-of-the-art password and token hashing algorithm (winner of the Password Hashing Competition). |
| **PostgreSQL 17**                   | Relational primary data store for persistent user accounts and multi-device session records (`AuthSession`).     |
| **Prisma ORM**                      | Type-safe database queries, transactional integrity (`prisma.$transaction`), and schema migrations.              |
| **Redis 7** _(Future Coordination)_ | Planned cache layer for distributed rate-limiting, user presence heartbeats, and rapid session invalidation.     |

---

## 3. Authentication Architecture & Lifecycle

WorkSphere adopts a **hybrid stateless/stateful token architecture**:

- **Access Tokens are Stateless**: Verified cryptographically via public/private or symmetric keys without database lookups, ensuring high throughput.
- **Refresh Tokens are Stateful**: Bound to an `AuthSession` record in PostgreSQL, enabling session tracking, immediate revocation, remote logout, and token reuse anomaly detection.

### Complete Lifecycle Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Client (Web / Mobile)
    participant Auth as AuthController / AuthService
    participant Pass as PasswordService (Argon2)
    participant DB as PostgreSQL (Prisma)
    participant API as Protected APIs (Tasks / Projects)

    %% Registration Flow
    rect rgb(240, 248, 255)
    Note over User, DB: 1. Registration Flow
    User->>Auth: POST /api/v1/auth/register (name, email, password)
    Auth->>Pass: hash(password) -> passwordHash
    Auth->>DB: prisma.user.create({ email, name, passwordHash })
    DB-->>Auth: User record created
    Auth-->>User: 201 Created (User profile without password)
    end

    %% Login Flow
    rect rgb(245, 255, 245)
    Note over User, DB: 2. Login Flow
    User->>Auth: POST /api/v1/auth/login (email, password)
    Auth->>DB: prisma.user.findUnique({ email })
    DB-->>Auth: User with passwordHash
    Auth->>Pass: verify(passwordHash, password)
    Pass-->>Auth: Valid credentials
    Auth->>Pass: hash(newRefreshToken) -> tokenHash
    Auth->>DB: prisma.authSession.create({ userId, refreshTokenHash, userAgent, ipAddress, expiresAt })
    DB-->>Auth: Created AuthSession
    Auth-->>User: 200 OK [Body: accessToken (15m), Cookie: refreshToken (7d, HttpOnly)]
    end

    %% Authenticated Request
    rect rgb(255, 250, 240)
    Note over User, API: 3. Authenticated Request
    User->>API: GET /api/v1/projects (Header: Authorization Bearer <accessToken>)
    API->>API: JwtAuthGuard -> JwtStrategy.validate(payload)
    API-->>User: 200 OK (Protected Data)
    end

    %% Refresh Token Rotation
    rect rgb(255, 245, 255)
    Note over User, DB: 4. Refresh Token Rotation (RTR)
    User->>Auth: POST /api/v1/auth/refresh (Cookie: refreshToken containing sid & jti)
    Auth->>DB: prisma.authSession.findUnique({ where: { id: payload.sid } })
    Auth->>Pass: verify(refreshTokenHash, refreshToken)
    Note over Auth, DB: Atomic Session Rotation (Prisma Transaction)
    Auth->>Pass: hash(newRefreshToken) -> newTokenHash
    Auth->>DB: update existing session (refreshTokenHash = newTokenHash, lastUsedAt = now())
    Auth-->>User: 200 OK [Body: newAccessToken, Cookie: newRefreshToken]
    end

    %% Logout & Revocation
    rect rgb(255, 240, 240)
    Note over User, DB: 5. Logout & Revocation
    User->>Auth: POST /api/v1/auth/logout
    Auth->>DB: prisma.authSession.update({ revokedAt: now() })
    Auth-->>User: 200 OK (Cleared HttpOnly Cookies)
    end
```

---

## 4. Access Token Specification

- **Purpose**: Authenticates standard HTTP REST queries and WebSocket connections.
- **Lifetime**: **15 minutes** (short-lived to minimize damage if intercepted).
- **Transport**: HTTP Request Header `Authorization: Bearer <token>`.
- **Stateless Verification**: The server verifies the token signature using the secret key (`JWT_ACCESS_SECRET`). No database queries are required on every standard API call.

### JWT Payload Structure

```typescript
export interface JwtAccessPayload {
  sub: string; // User ID (cuid)
  email: string; // User Email
  roles: string[]; // System / global roles
  permissions: string[]; // Fine-grained permission keys
  sessionId: string; // Current AuthSession ID
  iat?: number; // Issued at timestamp
  exp?: number; // Expiration timestamp
}
```

### Security Considerations:

- Never place passwords, secrets, or sensitive PII into the access token payload (JWT payloads are Base64Url-encoded and readable by anyone).
- Keep payloads compact to prevent HTTP header bloat on high-frequency requests.

---

## 5. Refresh Token Specification

- **Purpose**: Obtains a fresh access token (and rotating refresh token) without requiring the user to re-enter credentials.
- **Lifetime**: **7 days** (sliding window or fixed lifecycle).
- **Browser Transport**: Stored inside a secure **`HttpOnly` Cookie**, inaccessible to client-side JavaScript (`document.cookie`), mitigating Cross-Site Scripting (XSS) extraction.
- **Database Storage**: Stored exclusively as an **Argon2 hash** in PostgreSQL (`AuthSession.refreshTokenHash`). Never store plain-text tokens.

### JWT Refresh Token Payload Structure

The refresh token is signed with `JWT_REFRESH_SECRET` and contains:

```typescript
export interface JwtRefreshPayload {
  sub: string; // User ID (User.id)
  sid: string; // Session ID (AuthSession.id - identifies the persistent device session)
  jti: string; // JWT ID (cryptographically random UUID uniquely identifying this token instance)
  iat?: number;
  exp?: number;
}
```

- **`sid` (Session ID)**: Maps directly to the existing `AuthSession` row in PostgreSQL.
- **`jti` (JWT ID)**: Guarantees that every generated refresh token is globally unique, even if issued within the same second.

### Refresh Token Rotation (RTR) on Existing Session

WorkSphere enforces **one persistent `AuthSession` record per login/device**:

1. When the client calls `POST /api/v1/auth/refresh`, the server extracts the refresh token from the cookie and validates its signature.
2. The server queries the database for the session:
   ```typescript
   const session = await prisma.authSession.findUnique({
     where: { id: payload.sid },
   });
   ```
3. The server checks that the session exists, is not revoked (`revokedAt === null`), and has not expired (`expiresAt > now()`).
4. The server verifies the incoming token against the stored hash:
   ```typescript
   const isValid = await argon2.verify(
     session.refreshTokenHash,
     rawRefreshToken,
   );
   ```
5. If valid:
   - Generate a **new access token** (15m) and a **new refresh token** (7d) with a fresh `jti`.
   - Update the **existing session record** with the new hash and timestamp:
     ```typescript
     await prisma.authSession.update({
       where: { id: payload.sid },
       data: {
         refreshTokenHash: await argon2.hash(newRefreshToken),
         lastUsedAt: new Date(),
       },
     });
     ```
   - Set the new refresh token in the `HttpOnly` cookie and return the new access token in the response body.

### Token Reuse Detection & Revocation

If an attacker intercepts an old refresh token and attempts to use it after rotation:

1. The server extracts `sid` and loads the session.
2. The incoming old token does **not** match the newly rotated `refreshTokenHash` on the session (or `revokedAt` is already set).
3. **Theft Detection Trigger**: The server detects an unauthorized replay attempt.
   - **Immediate Action**: Revoke the affected session immediately:
     ```typescript
     await prisma.authSession.update({
       where: { id: payload.sid },
       data: { revokedAt: new Date() },
     });
     ```
   - Deny the request with `401 Unauthorized`.
   - Both the attacker and the legitimate user will fail subsequent attempts, protecting the account and forcing re-authentication.
   - A security alert (`AUTH_TOKEN_REUSE_DETECTED`) is logged into the MongoDB activity log.

---

## 6. Multi-Device Session Management

Users expect to access WorkSphere seamlessly across multiple devices (e.g., MacBook, home PC, iPhone).

### Key Capabilities:

1. **One Session Record per Device**: Logging in on a device initializes a single `AuthSession` row that persists across token rotations until logout or revocation.
2. **Device & Location Fingerprinting**: Every session records `userAgent`, client `ipAddress`, and `lastUsedAt` to identify the device and track its activity (e.g., _"Chrome on macOS"_ vs _"Safari on iOS"_).
3. **Session Revocation Options**:
   - **Single Device Logout (`POST /api/v1/auth/logout`)**: Marks `revokedAt = now()` on the active device session and clears local cookies.
   - **Remote Revoke Specific Session (`DELETE /api/v1/auth/sessions/:sessionId`)**: Allows a user to remotely disconnect a lost or stolen device from account settings.
   - **Revoke All Other Sessions (`POST /api/v1/auth/sessions/revoke-others`)**: Terminates all sessions belonging to the user except the current `sid`.
   - **Emergency Killswitch (`POST /api/v1/auth/sessions/revoke-all`)**: Triggered on password change, password reset, or account compromise to terminate all active sessions across all devices immediately.

---

## 7. Database Design (Finalized `AuthSession` Model)

> [!NOTE]
> **Status: PLANNED / SCHEMA DEFINED**. This schema design is defined in `apps/api/prisma/schema.prisma` and will be formally applied in Step 17.2 via a Prisma forward migration.

### Finalized Schema

```prisma
// apps/api/prisma/schema.prisma

model AuthSession {
  id               String    @id @default(uuid())
  userId           String
  refreshTokenHash String    @unique

  expiresAt        DateTime
  revokedAt        DateTime?
  lastUsedAt       DateTime?

  userAgent        String?
  ipAddress        String?

  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  user             User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, revokedAt, expiresAt])
  @@index([userId, createdAt])
  @@index([expiresAt])
}
```

### User-to-AuthSession Relationship

In the `User` model (`apps/api/prisma/schema.prisma`):

```prisma
model User {
  // ... existing fields
  sessions AuthSession[]
}
```

- **Relationship**: One-to-Many (`User` 1 ── * `AuthSession`). A user can have multiple concurrent active sessions across different devices.
- **Cascade Behavior**: `onDelete: Cascade`. If a user account is deleted, all associated `AuthSession` records are automatically removed by PostgreSQL.

### Field Rationale & Constraints

| Field              | Type        | Constraint                | Architectural Purpose                                                                                    |
| :----------------- | :---------- | :------------------------ | :------------------------------------------------------------------------------------------------------- |
| `id`               | `String`    | `@id`, `@default(uuid())` | Unique session identifier referenced as the `sid` claim in refresh tokens.                               |
| `userId`           | `String`    | Foreign Key               | Links the session to the owning `User`. Cascades on user deletion.                                       |
| `refreshTokenHash` | `String`    | `@unique`                 | Secure Argon2 hash of the active refresh token. Unique index prevents collision and enables O(1) lookup. |
| `expiresAt`        | `DateTime`  | Indexed                   | Hard expiration timestamp (7 days from issue). Used for validity checks and automated session pruning.   |
| `revokedAt`        | `DateTime?` | Indexed, Nullable         | Timestamp when session was terminated or revoked. `null` indicates an active session.                    |
| `lastUsedAt`       | `DateTime?` | Nullable                  | Updated on every token refresh (`POST /api/v1/auth/refresh`) to track device activity time.              |
| `userAgent`        | `String?`   | Nullable                  | Captures browser and OS for user-facing active session management UI.                                    |
| `ipAddress`        | `String?`   | Nullable                  | Captures source IP address for security audits and location indicators.                                  |
| `createdAt`        | `DateTime`  | `@default(now())`         | Creation timestamp of the device session.                                                                |
| `updatedAt`        | `DateTime`  | `@updatedAt`              | Automatic timestamp updated on every token rotation or revocation.                                       |

### Index Strategy

1. **`refreshTokenHash` (`@unique`)**:
   - Ensures each active token hash is globally unique and indexed with a B-tree index for instantaneous lookup.
2. **`@@index([userId, revokedAt, expiresAt])`**:
   - High-performance composite index covering the exact query executed during token refresh and session validation:
     ```sql
     SELECT * FROM "AuthSession" WHERE "userId" = $1 AND "revokedAt" IS NULL AND "expiresAt" > NOW();
     ```
3. **`@@index([userId, createdAt])`**:
   - Composite index optimized for listing a user's active/historical devices sorted chronologically (`GET /api/v1/auth/sessions`).
4. **`@@index([expiresAt])`**:
   - Dedicated index enabling efficient background deletion of expired sessions by BullMQ cleanup workers without scanning the entire table:
     ```sql
     DELETE FROM "AuthSession" WHERE "expiresAt" < NOW();
     ```

---

## 8. Security Decisions & Defense-in-Depth

1. **Argon2id for Credential Hashing**:
   - Passwords and refresh tokens are hashed using Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 4`).
   - Resistant to GPU and ASIC brute-force attacks compared to legacy SHA or MD5 algorithms.
2. **Zero Plain-Text Token Storage**:
   - Even if the PostgreSQL database is compromised in a data breach, attackers cannot forge sessions because refresh tokens are stored exclusively as one-way hashes.
3. **Secure HttpOnly Cookie Attributes**:
   - `httpOnly: true`: Completely prevents JavaScript access, defeating XSS cookie theft.
   - `secure: true`: In production, cookies are transmitted exclusively over encrypted HTTPS connections.
   - `sameSite: 'lax'`: Browsers will not send the cookie on cross-site requests, mitigating Cross-Site Request Forgery (CSRF).
   - `path: '/api/v1/auth'`: The cookie is scoped strictly to auth endpoints and never attached to standard REST or asset requests.
4. **CSRF Mitigation**:
   - Access tokens are transmitted in HTTP `Authorization` headers (inherently immune to CSRF).
   - Refresh requests are protected by SameSite cookie policies and custom header verification (`X-Requested-With`).
5. **Environment-Based JWT Secrets**:
   - Cryptographic signing keys (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) are loaded from environment variables and never committed to source control.
6. **Zero Token Logging**:
   - `AppLoggerService` and `HttpExceptionFilter` must strip Authorization headers, cookies, and password fields before writing logs to avoid credential leakage.
7. **Zero-Trust Client Data**:
   - Never trust client-provided user IDs, roles, or permissions in query/body parameters. Derive identity exclusively from verified JWT payload claims.

---

## 9. Planned NestJS Module Structure

The authentication domain will be encapsulated in `apps/api/src/modules/auth/`:

```text
apps/api/src/modules/auth/
├── dto/
│   ├── register.dto.ts               # Input validation for user registration
│   ├── login.dto.ts                  # Input validation for login
│   ├── refresh-token.dto.ts          # DTO for mobile token refresh
│   ├── forgot-password.dto.ts        # Password reset initiation
│   ├── reset-password.dto.ts         # Password reset completion
│   └── auth-response.dto.ts          # Swagger documented response envelopes
├── strategies/
│   ├── jwt-access.strategy.ts        # Passport strategy extracting Bearer JWT
│   └── jwt-refresh.strategy.ts       # Passport strategy extracting HttpOnly cookie
├── guards/
│   ├── jwt-auth.guard.ts             # Global authentication guard respecting @Public()
│   └── jwt-refresh.guard.ts          # Guard dedicated to /auth/refresh
├── decorators/
│   └── (Integrates with common/decorators: @Public, @CurrentUser, @Roles, @Permissions)
├── services/
│   ├── password.service.ts           # Argon2 password & token hashing
│   ├── token.service.ts              # JWT signing & verification utilities
│   └── session.service.ts            # PostgreSQL AuthSession CRUD & rotation
├── auth.controller.ts                # Thin HTTP endpoint definitions
├── auth.service.ts                   # Core registration, login, and logout workflows
├── auth.constants.ts                 # Token expiry, cookie names, and metadata keys
└── auth.module.ts                    # Module declaration & provider wiring
```

---

## 10. API Endpoints

| Method   | Endpoint                       | Access               | Status          | Purpose                                                                     |
| :------- | :----------------------------- | :------------------- | :-------------- | :-------------------------------------------------------------------------- |
| `POST`   | `/api/v1/auth/register`        | `@Public()`          | **Implemented** | Creates a new user account with Argon2id hashed password and safe response. |
| `POST`   | `/api/v1/auth/login`           | `@Public()`          | **In Progress** | Verifies credentials, initializes `AuthSession`, returns tokens.            |
| `POST`   | `/api/v1/auth/refresh`         | `@Public()` (Cookie) | _Planned_       | Rotates refresh token, updates session, returns fresh access token.         |
| `POST`   | `/api/v1/auth/logout`          | Authenticated        | _Planned_       | Revokes the active device session and clears auth cookies.                  |
| `POST`   | `/api/v1/auth/logout-all`      | Authenticated        | _Planned_       | Revokes all active sessions across all devices for current user.            |
| `POST`   | `/api/v1/auth/forgot-password` | `@Public()`          | _Planned_       | Generates a time-limited password reset cryptographic token.                |
| `POST`   | `/api/v1/auth/reset-password`  | `@Public()`          | _Planned_       | Validates reset token and sets new Argon2 hashed password.                  |
| `GET`    | `/api/v1/auth/me`              | Authenticated        | _Planned_       | Returns current authenticated user profile (`request.user`).                |
| `GET`    | `/api/v1/auth/sessions`        | Authenticated        | _Planned_       | Lists all active multi-device sessions for current user.                    |
| `DELETE` | `/api/v1/auth/sessions/:id`    | Authenticated        | _Planned_       | Remotely terminates a specific device session.                              |

### 10.1 Registration Endpoint Details (`POST /api/v1/auth/register`)

- **Controller & Route**: `AuthController.register()` in `apps/api/src/modules/auth/auth.controller.ts` annotated with `@Public()`, `@Post('register')`, `@HttpCode(HttpStatus.CREATED)`, and `@ResponseMessage('Account registered successfully')`.
- **DTO Validation Rules (`RegisterDto`)**:
  - `name`: `@IsString()`, `@MinLength(2)`, `@MaxLength(80)`, trimmed via `@Transform()`.
  - `email`: `@IsEmail()`, `@MaxLength(254)`, trimmed and lowercased via `@Transform()`.
  - `password`: `@IsString()`, `@MinLength(12)`, `@MaxLength(128)`.
- **Argon2 Password Hashing**: Calls `this.passwordService.hashPassword(password)` using Argon2id (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
- **Duplicate Email Handling**:
  1. Application-level check via `prisma.user.findUnique({ where: { email } })` throwing `ConflictException('Email is already registered.')`.
  2. Database-level safety net catching Prisma unique constraint violation code `P2002` and re-throwing `ConflictException('Email is already registered.')`.
- **Safe User Response**: Explicit Prisma select projection `{ id: true, name: true, email: true, createdAt: true }` ensuring `passwordHash` is never exposed in memory or in HTTP responses.
- **Envelope Wrapping**: Results are automatically wrapped by the global `ResponseInterceptor` with HTTP 201, `requestId`, and timestamp.

### 10.2 Login Endpoint Details (`POST /api/v1/auth/login`)

- **Controller & Route**: `AuthController.login()` in `apps/api/src/modules/auth/auth.controller.ts` annotated with `@Public()`, `@Post('login')`, `@HttpCode(HttpStatus.OK)`, and `@ResponseMessage('Login successful')`.
- **DTO Validation Rules (`LoginDto`)**:
  - `email`: `@IsEmail()`, `@MaxLength(254)`, trimmed and normalized to lowercase via `@Transform()`.
  - `password`: `@IsString()`, `@MinLength(12)`, `@MaxLength(128)`.
- **Argon2 Password Verification**: Fetches `user.passwordHash` and executes `await this.passwordService.verifyPassword(password, user.passwordHash)`.
- **Generic Invalid-Credentials Response**: Throws identical `UnauthorizedException('Invalid email or password.')` when the user does not exist OR when the password does not match. This prevents account enumeration and timing side-channel attacks.
- **Safe User Response**: Returns `{ user: { id: user.id, name: user.name, email: user.email } }` strictly excluding `passwordHash`.
- **Pending Work**: Token generation (stateless JWT access token and rotating refresh token) and persistent `AuthSession` initialization are scheduled for Steps 17.7 and 17.8.

- **Controller & Route**: `AuthController.register()` in `apps/api/src/modules/auth/auth.controller.ts` annotated with `@Public()`, `@Post('register')`, `@HttpCode(HttpStatus.CREATED)`, and `@ResponseMessage('Account registered successfully')`.
- **DTO Validation Rules (`RegisterDto`)**:
  - `name`: `@IsString()`, `@MinLength(2)`, `@MaxLength(80)`, trimmed via `@Transform()`.
  - `email`: `@IsEmail()`, `@MaxLength(254)`, trimmed and lowercased via `@Transform()`.
  - `password`: `@IsString()`, `@MinLength(12)`, `@MaxLength(128)`.
- **Argon2 Password Hashing**: Calls `this.passwordService.hashPassword(password)` using Argon2id (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
- **Duplicate Email Handling**:
  1. Application-level check via `prisma.user.findUnique({ where: { email } })` throwing `ConflictException('Email is already registered.')`.
  2. Database-level safety net catching Prisma unique constraint violation code `P2002` and re-throwing `ConflictException('Email is already registered.')`.
- **Safe User Response**: Explicit Prisma select projection `{ id: true, name: true, email: true, createdAt: true }` ensuring `passwordHash` is never exposed in memory or in HTTP responses.
- **Envelope Wrapping**: Results are automatically wrapped by the global `ResponseInterceptor` with HTTP 201, `requestId`, and timestamp.

### 10.2 Login Endpoint Details (`POST /api/v1/auth/login`)

- **Controller & Route**: `AuthController.login()` in `apps/api/src/modules/auth/auth.controller.ts` annotated with `@Public()`, `@Post('login')`, `@HttpCode(HttpStatus.OK)`, and `@ResponseMessage('Login successful')`.
- **DTO Validation Rules (`LoginDto`)**:
  - `email`: `@IsEmail()`, `@MaxLength(254)`, trimmed and normalized to lowercase via `@Transform()`.
  - `password`: `@IsString()`, `@MinLength(12)`, `@MaxLength(128)`.
- **Argon2 Password Verification**: Fetches `user.passwordHash` and executes `await this.passwordService.verifyPassword(password, user.passwordHash)`.
- **Generic Invalid-Credentials Response**: Throws identical `UnauthorizedException('Invalid email or password.')` when the user does not exist OR when the password does not match. This prevents account enumeration and timing side-channel attacks.
- **Safe User Response**: Returns `{ user: { id: user.id, name: user.name, email: user.email } }` strictly excluding `passwordHash`.
- **Pending Work**: Token generation (stateless JWT access token and rotating refresh token) and persistent `AuthSession` initialization are scheduled for Steps 17.7 and 17.8.

---

## 11. Implementation Roadmap (Phase 17)

The implementation follows a strict, incremental path:

- **17.1 — Authentication architecture and planning** _(COMPLETE)_: Formalize specifications and architecture documents.
- **17.2 — Authentication database schema** _(SCHEMA DEFINED / PENDING MIGRATION)_: Add `AuthSession` model to Prisma schema, run forward migration.
- **17.3 — Install authentication dependencies** _(COMPLETE)_: Installed `@nestjs/passport`, `@nestjs/jwt`, `passport`, `passport-jwt`, `argon2`, and `cookie-parser`.
- **17.4 — Password hashing using Argon2** _(COMPLETE)_: Implemented `PasswordService` in `common/services/password.service.ts` with Argon2id configuration.
- **17.5 — User registration** _(COMPLETE)_: Created `RegisterDto` with strict validation, duplicate email conflict handling, Argon2 password hashing, and safe user projection.
- **17.6 — User login** _(COMPLETE)_: Verified credentials with Argon2id, generated access token (15m) and refresh token (7d), and set HttpOnly cookie.
- **17.7 — JWT access-token generation** _(COMPLETE)_: Configured `JwtModule` with `JWT_ACCESS_SECRET` and `JWT_ACCESS_EXPIRES_IN`.
- **17.8 — Refresh-token generation and storage** _(COMPLETE)_: Created `AuthSession` with cryptographically secure SHA-256 token hash.
- **17.9 — Refresh-token rotation** _(COMPLETE)_: Implemented token rotation and instant session revocation upon reuse detection.
- **17.10 — Session management** _(COMPLETE)_: Tracked userAgent, IP, and multi-device active sessions.
- **17.11 — Logout and session revocation** _(COMPLETE)_: Implemented `/logout` (single-session) and `/logout-all` (all devices).
- **17.12 — Forgot and reset password** _(COMPLETE)_: Implemented `PasswordResetToken` workflows and mass session revocation on password update.
- **17.13 — JWT strategy** _(COMPLETE)_: Implemented `JwtStrategy` with Passport JWT extracting Bearer tokens.
- **17.14 — JWT authentication guard** _(COMPLETE)_: Implemented `JwtAuthGuard` supporting `@Public()`.
- **17.15 — Global authentication guard** _(COMPLETE)_: Registered `JwtAuthGuard` globally via `APP_GUARD`.
- **17.16 — Integrate `@Public()` and `@CurrentUser()`** _(COMPLETE)_: Wrote decorators for auth bypass and parameter extraction.
- **17.17 — Roles and permissions guards (RBAC)** _(COMPLETE)_: Implemented `RolesGuard`, `PermissionsGuard`, and `AuthorizationService` enforcing Workspace and Project roles and granular permissions.
- **17.18 — Swagger authentication documentation** _(COMPLETE)_: Annotated all endpoints with `@ApiTags('Authentication')`, `@ApiBearerAuth()`, and response models.

---

## 12. Architectural Decision Records (ADRs)

### ADR 1: Why JWT Access Tokens?

- **Decision**: Use stateless JWT access tokens for authenticating standard API calls.
- **Rationale**: Eliminates a database query on every HTTP request across our modular monolith. High performance, standard format, easily validated by in-process NestJS guards.

### ADR 2: Why Stateful Refresh Tokens & PostgreSQL Sessions?

- **Decision**: Store hashed refresh tokens inside a relational `AuthSession` table in PostgreSQL.
- **Rationale**: Pure stateless JWTs cannot be revoked before they expire. Storing sessions gives WorkSphere complete control to terminate sessions on stolen devices, execute remote logouts, and enforce single or multi-device limits.

### ADR 3: Why Argon2 for Hashing?

- **Decision**: Use Argon2id instead of bcrypt or PBKDF2.
- **Rationale**: Argon2 won the Password Hashing Competition and provides superior memory-hardness, making it computationally prohibitive to crack using parallel GPU or custom ASIC hardware.

### ADR 4: Why a Modular Monolith Instead of Microservices?

- **Decision**: Run authentication inside `apps/api` rather than an isolated Auth microservice.
- **Rationale**: Avoids network hops, distributed transaction failures, gRPC/RPC serialization overhead, and dual deployment complexity. In-process dependency injection allows other domain modules (`users`, `workspaces`) to communicate with `AuthService` with zero network overhead.

---

## 13. Role-Based Access Control (RBAC) Architecture

WorkSphere enforces authorization separately from authentication:

1. **Authentication (AuthN)**: Handled by `JwtStrategy` and `JwtAuthGuard`, validating token signatures and injecting verified `AuthenticatedUser` into `request.user`.
2. **Authorization (AuthZ)**: Handled by `RolesGuard`, `PermissionsGuard`, and `AuthorizationService`.

### 13.1 Workspace Roles Hierarchy

| Workspace Role | Key Capabilities & Restrictions |
| :--- | :--- |
| **`OWNER`** | Full workspace authority. Manages billing, workspace settings, role assignments. **Exclusive right to delete workspace or transfer ownership**. Cannot be removed or demoted by others. |
| **`ADMIN`** | Manages workspace members, invites users, manages projects, and configures workspace settings. Cannot delete workspace. |
| **`MEMBER`** | Standard collaborative access. Creates projects, manages assigned tasks, participates in team chat. |
| **`GUEST`** | Read-only / limited commenting access. Restrictive access to explicitly shared projects/tasks. |

### 13.2 Project Roles Hierarchy

| Project Role | Key Capabilities & Restrictions |
| :--- | :--- |
| **`PROJECT_ADMIN`** | Manages project settings, member assignments, and all project task pipelines. Workspace `OWNER` and `ADMIN` automatically inherit `PROJECT_ADMIN` privileges across all workspace projects. |
| **`EDITOR`** | Creates and updates tasks, modifies task status/priority, leaves comments, participates in chat discussions. |
| **`VIEWER`** | Read-only access to project overview, task boards, and comments. Cannot modify tasks or delete resources. |

### 13.3 Granular Permission Registry

Permissions follow a hierarchical `resource.action` naming convention:
- **Workspace**: `workspace.create`, `workspace.read`, `workspace.update`, `workspace.delete`, `workspace.invite`, `workspace.manage_members`.
- **Project**: `project.create`, `project.read`, `project.update`, `project.delete`, `project.manage_members`.
- **Task**: `task.create`, `task.read`, `task.update`, `task.delete`, `task.assign`, `task.comment`.
- **Chat**: `chat.read`, `chat.send`, `chat.delete`.

### 13.4 Guard Execution Flow

```mermaid
flowchart TD
    Req[Incoming HTTP Request] --> JWT[JwtAuthGuard (Authentication)]
    JWT -->|Valid JWT| Extraction[Extract Context (workspaceId, projectId, taskId)]
    JWT -->|Invalid / Missing| 401[401 Unauthorized]
    Extraction --> Roles{Has @Roles()?}
    Roles -->|Yes| RolesG[RolesGuard verifies membership & role]
    Roles -->|No| Perms{Has @Permissions()?}
    RolesG -->|Role matches| Perms
    RolesG -->|Role denied| 403[403 Forbidden]
    Perms -->|Yes| PermsG[PermissionsGuard verifies granular capabilities]
    Perms -->|No| Handler[Controller Route Handler]
    PermsG -->|All granted| Handler
    PermsG -->|Missing permission| 403
```

