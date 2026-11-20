# WorkSphere: Authentication & Session Management Architecture

> **Status:** Architecture Approved / In Progress (Implementation: Phase 17)  
> **Target Module:** `apps/api/src/modules/auth/`  
> **Last Updated:** 20 November 2026  

---

## 1. Overview

### 1.1 What is Authentication?
**Authentication (AuthN)** is the process of verifying that an entity (a user or service) is genuinely who they claim to be. In WorkSphere, authentication proves that the user submitting credentials (email and password, or token) is the verified owner of that user account.

### 1.2 Authentication vs. Authorization
It is vital to distinguish clearly between identity verification and access permissions:

| Dimension | Authentication (AuthN) | Authorization (AuthZ) |
| :--- | :--- | :--- |
| **Question** | *"Who are you?"* | *"What are you permitted to do?"* |
| **Mechanism** | Email/password, Argon2 verify, JWT access & refresh tokens | RBAC roles (`OWNER`, `ADMIN`, `MEMBER`), permission capability keys |
| **Enforcement** | `JwtAuthGuard`, `JwtStrategy`, `Passport` | `RolesGuard`, `PermissionsGuard`, workspace membership checks |
| **Context** | Injects verified `AuthenticatedUser` into `request.user` | Validates `request.user` claims against target workspace/project resource |

### 1.3 Why WorkSphere Needs Authentication
WorkSphere is an enterprise-grade, multi-tenant collaboration platform handling sensitive project hierarchies, proprietary task pipelines, team discussions, and internal file attachments. Authentication is foundational to:
1. **Tenant & Data Isolation**: Guarantee that users only see data belonging to workspaces they are members of.
2. **Accountability & Audit Trails**: Accurately attribute every task change, comment, and chat message to a verified user identity.
3. **Multi-Device Mobility**: Allow users to securely stay logged in across laptops, smartphones, and tablets simultaneously, with full control over each active session.
4. **Security Defense**: Protect user credentials and sessions against credential stuffing, brute force, token theft, and cross-site scripting (XSS).

---

## 2. Technology Stack

WorkSphere utilizes industry-standard, high-performance libraries integrated into its **Modular Monolith** architecture:

| Library / Tool | Role in Authentication & Session System |
| :--- | :--- |
| **NestJS 12+** | Application runtime, dependency injection, controllers, guards, and lifecycle hooks (`apps/api`). |
| **Passport & `@nestjs/passport`** | Standardized authentication framework abstracting credential and token verification workflows. |
| **`@nestjs/jwt` & `passport-jwt`** | High-performance JWT signing, cryptographic validation, and header/cookie payload extractors. |
| **Argon2 (`argon2`)** | Memory-hard, state-of-the-art password and token hashing algorithm (winner of the Password Hashing Competition). |
| **PostgreSQL 17** | Relational primary data store for persistent user accounts and multi-device session records (`AuthSession`). |
| **Prisma ORM** | Type-safe database queries, transactional integrity (`prisma.$transaction`), and schema migrations. |
| **Redis 7** *(Future Coordination)* | Planned cache layer for distributed rate-limiting, user presence heartbeats, and rapid session invalidation. |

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
    User->>Auth: POST /api/v1/auth/refresh (Cookie: refreshToken)
    Auth->>DB: prisma.authSession.findUnique({ id })
    Auth->>Pass: verify(refreshTokenHash, refreshToken)
    Note over Auth, DB: Atomic Session Rotation (Prisma Transaction)
    Auth->>Pass: hash(newRefreshToken) -> newTokenHash
    Auth->>DB: update session (refreshTokenHash = newTokenHash, replacedBy = newId)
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
  sub: string;            // User ID (cuid)
  email: string;          // User Email
  roles: string[];        // System / global roles
  permissions: string[];  // Fine-grained permission keys
  sessionId: string;      // Current AuthSession ID
  iat?: number;           // Issued at timestamp
  exp?: number;           // Expiration timestamp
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

### Refresh Token Rotation (RTR) & Reuse Detection
To prevent replay attacks:
1. Every time a refresh token is presented at `/api/v1/auth/refresh`, the server invalidates that token and issues a new pair.
2. The `AuthSession` in PostgreSQL is updated with the new token hash.
3. **Theft Detection Trigger**: If a token that has already been rotated or revoked is submitted, the server assumes the token was stolen.
   - **Immediate Action**: Revoke the session immediately (`revokedAt = now()`), block all access, and return `401 Unauthorized`.
   - Log a high-severity security alert in MongoDB activity logs.

---

## 6. Multi-Device Session Management

Users expect to access WorkSphere seamlessly across multiple devices (e.g., MacBook, home PC, iPhone). 

### Key Capabilities:
1. **Independent Login Sessions**: Logging into a new device creates an independent `AuthSession` record. Logging out of a phone does not affect the desktop session.
2. **Device & Location Fingerprinting**: Every session records `userAgent` and client `ipAddress` to identify the device (e.g., *"Chrome on macOS"* vs *"Safari on iOS"*).
3. **Session Revocation Options**:
   - **Single Device Logout (`POST /api/v1/auth/logout`)**: Revokes the active device session and clears local cookies.
   - **Remote Revoke Specific Session (`DELETE /api/v1/auth/sessions/:sessionId`)**: Allows a user to remotely disconnect a lost or stolen device from account settings.
   - **Revoke All Other Sessions (`POST /api/v1/auth/sessions/revoke-others`)**: Terminates all sessions except the current one.
   - **Emergency Killswitch (`POST /api/v1/auth/sessions/revoke-all`)**: Triggered on password change, password reset, or account compromise to terminate all active sessions across all devices immediately.

---

## 7. Database Design (Proposed `AuthSession` Model)

> [!IMPORTANT]
> **Status: PLANNED**. This schema design will be formally introduced in Step 17.2 via a Prisma forward migration.

### Proposed Schema

```prisma
// apps/api/prisma/schema.prisma

model AuthSession {
  id                  String    @id @default(cuid())
  userId              String
  refreshTokenHash    String    @unique
  expiresAt           DateTime
  revokedAt           DateTime?
  replacedBySessionId String?   // Points to the successor session on token rotation
  userAgent           String?   // Browser / platform information
  ipAddress           String?   // Originating IP for security audits
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
  @@index([revokedAt])
}
```

### Field Rationale & Constraints

| Field | Type | Constraint | Architectural Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id`, cuid | Unique session identifier referenced in JWT access tokens. |
| `userId` | `String` | Foreign Key | Links the session to the owning `User`. Cascades on user deletion. |
| `refreshTokenHash` | `String` | `@unique` | Secure Argon2 hash of the active refresh token. Indexed for fast lookup. |
| `expiresAt` | `DateTime` | Indexed | Hard expiration timestamp (7 days from creation). Used for session pruning. |
| `revokedAt` | `DateTime?` | Indexed, Nullable | Timestamp when session was terminated or revoked. `null` indicates active session. |
| `replacedBySessionId`| `String?` | Nullable | Audit pointer to successor session ID in the token rotation chain. |
| `userAgent` | `String?` | Nullable | Captures browser and OS for user-facing active session management UI. |
| `ipAddress` | `String?` | Nullable | Captures source IP address for anomaly detection and audit trails. |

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

## 10. Planned API Endpoints

> [!NOTE]
> All endpoints below are **PLANNED** for implementation in Phase 17.

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | `@Public()` | Creates a new user account with hashed password. |
| `POST` | `/api/v1/auth/login` | `@Public()` | Verifies credentials, initializes `AuthSession`, returns tokens. |
| `POST` | `/api/v1/auth/refresh` | `@Public()` (Cookie) | Rotates refresh token, updates session, returns fresh access token. |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revokes the active device session and clears auth cookies. |
| `POST` | `/api/v1/auth/logout-all` | Authenticated | Revokes all active sessions across all devices for current user. |
| `POST` | `/api/v1/auth/forgot-password`| `@Public()` | Generates a time-limited password reset cryptographic token. |
| `POST` | `/api/v1/auth/reset-password` | `@Public()` | Validates reset token and sets new Argon2 hashed password. |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns current authenticated user profile (`request.user`). |
| `GET` | `/api/v1/auth/sessions` | Authenticated | Lists all active multi-device sessions for current user. |
| `DELETE` | `/api/v1/auth/sessions/:id` | Authenticated | Remotely terminates a specific device session. |

---

## 11. Implementation Roadmap (Phase 17)

The implementation will follow a strict, incremental path:

- **17.1 — Authentication architecture and planning** *(COMPLETE)*: Formalize specifications and architecture documents.
- **17.2 — Authentication database schema** *(PLANNED)*: Add `AuthSession` model to Prisma schema, run forward migration.
- **17.3 — Install authentication dependencies** *(PLANNED)*: Install `@nestjs/passport`, `@nestjs/jwt`, `passport`, `passport-jwt`, `argon2`, and `cookie-parser`.
- **17.4 — Password hashing using Argon2** *(PLANNED)*: Implement `PasswordService` with Argon2id configuration.
- **17.5 — User registration** *(PLANNED)*: Create registration DTO, service validation, and user creation.
- **17.6 — User login** *(PLANNED)*: Verify credentials, generate tokens, and create persistent session.
- **17.7 — JWT access-token generation** *(PLANNED)*: Configure `@nestjs/jwt` module with secret keys and 15-minute TTL.
- **17.8 — Refresh-token generation and storage** *(PLANNED)*: Generate cryptographically secure refresh token, hash it, store in `AuthSession`.
- **17.9 — Refresh-token rotation** *(PLANNED)*: Implement atomic token rotation and reuse detection transaction.
- **17.10 — Session management** *(PLANNED)*: Build session listing, device identification, and active session querying.
- **17.11 — Logout and session revocation** *(PLANNED)*: Implement single-session logout and multi-session revocation.
- **17.12 — Forgot and reset password** *(PLANNED)*: Implement password reset tokens and session invalidation on password change.
- **17.13 — JWT strategy** *(PLANNED)*: Implement `JwtAccessStrategy` mapping payloads to `AuthenticatedUser`.
- **17.14 — JWT authentication guard** *(PLANNED)*: Implement `JwtAuthGuard` handling token validation.
- **17.15 — Global authentication guard** *(PLANNED)*: Register `JwtAuthGuard` via `APP_GUARD` in `app.module.ts`.
- **17.16 — Integrate `@Public()` and `@CurrentUser()`** *(PLANNED)*: Wire existing common decorators to the auth guard and controllers.
- **17.17 — Roles and permissions guards** *(PLANNED)*: Implement RBAC guards validating user claims against endpoint requirements.
- **17.18 — Swagger authentication documentation** *(PLANNED)*: Annotate auth endpoints and models for interactive `/api/docs`.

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
