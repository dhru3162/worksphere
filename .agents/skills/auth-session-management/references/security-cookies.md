# Security, Cookies & CSRF Protection Reference

This document covers best practices for cookie transmission, CSRF protection, and token rotation security.

---

## 1. HttpOnly Cookie Security Flags

When setting authentication cookies, the following attributes must be enforced:

```typescript
import { CookieOptions } from 'express';

export const getRefreshCookieOptions = (isProduction: boolean): CookieOptions => ({
  httpOnly: true,              // Blocks access via JavaScript (document.cookie) -> XSS defense
  secure: isProduction,        // Transmitted only over HTTPS in production
  sameSite: 'lax',             // Protects against cross-site request forgery
  path: '/api/v1/auth',        // Scoped exclusively to authentication endpoints
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days (matching refresh token TTL)
});
```

---

## 2. CSRF (Cross-Site Request Forgery) Defense

Because access tokens are passed via the standard `Authorization: Bearer <token>` header, standard REST queries are inherently immune to CSRF.

However, because the **refresh token** is stored in a cookie, the `/api/v1/auth/refresh` endpoint must be protected:

1. **SameSite=Lax Policy**: Modern browsers will not send `SameSite=Lax` cookies on cross-origin POST requests initiated by third-party origins.
2. **Path Scoping**: The cookie `path` is set to `/api/v1/auth`, ensuring browsers never send the refresh cookie with normal API requests (`/api/v1/tasks`, `/api/v1/projects`).
3. **Custom Header Requirement**: The client web application (`apps/web`) must attach a custom header to state-changing auth requests:
   ```typescript
   headers: {
     'X-Requested-With': 'XMLHttpRequest'
   }
   ```
   Browsers disallow cross-origin requests from setting custom headers unless approved by the CORS preflight (`OPTIONS`) check.

---

## 3. Refresh Token Rotation & Theft Detection Mechanics

Token theft happens when an attacker steals a refresh token (e.g. from network interception or compromised storage).

### Protection Protocol:
1. When user refreshes, `Token_A` is submitted.
2. Server issues `Token_B` and replaces `refreshTokenHash` in PostgreSQL.
3. If the attacker later attempts to present `Token_A` (already rotated):
   - The server detects that `Token_A`'s hash does not match the active session hash.
   - **Immediate Revocation**: The server immediately marks the session as `isRevoked = true`.
   - The legitimate user and attacker will both fail subsequent refresh requests and be forced to authenticate from scratch.
   - An audit event (`AUTH_TOKEN_REUSE_DETECTED`) is logged into the MongoDB activity log.
