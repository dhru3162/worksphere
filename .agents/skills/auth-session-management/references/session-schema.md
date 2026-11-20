# Session Schema & Prisma Integration Reference

This document provides schema designs, indexes, and query patterns for persistent multi-device sessions in PostgreSQL using Prisma ORM.

---

## 1. Complete Prisma Schema Model

```prisma
// Add to apps/api/prisma/schema.prisma

model Session {
  id               String   @id @default(cuid())
  userId           String
  refreshTokenHash String   @unique
  userAgent        String?
  ipAddress        String?
  deviceType       String?  // Desktop, Mobile, Tablet, Unknown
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

Add the inverse relation to the existing `User` model:

```prisma
model User {
  // ... existing fields
  sessions Session[]
}
```

---

## 2. Common Prisma Query Patterns

### Create Session on Login
```typescript
async createSession(params: {
  userId: string;
  refreshTokenHash: string;
  userAgent?: string;
  ipAddress?: string;
  deviceType?: string;
  expiresAt: Date;
}): Promise<Session> {
  return this.prisma.session.create({
    data: {
      userId: params.userId,
      refreshTokenHash: params.refreshTokenHash,
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
      deviceType: params.deviceType,
      expiresAt: params.expiresAt,
    },
  });
}
```

### Validate and Rotate Session
```typescript
async rotateSession(params: {
  sessionId: string;
  oldTokenHash: string;
  newTokenHash: string;
  newExpiresAt: Date;
}): Promise<Session> {
  return this.prisma.$transaction(async (tx) => {
    const session = await tx.session.findUnique({
      where: { id: params.sessionId },
    });

    if (!session || session.isRevoked || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    if (session.refreshTokenHash !== params.oldTokenHash) {
      // Possible token reuse attack detected!
      await tx.session.update({
        where: { id: params.sessionId },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException('Security violation: token reuse detected');
    }

    return tx.session.update({
      where: { id: params.sessionId },
      data: {
        refreshTokenHash: params.newTokenHash,
        expiresAt: params.newExpiresAt,
      },
    });
  });
}
```

### Session Revocation Patterns
```typescript
// Revoke single session (standard logout)
await prisma.session.update({
  where: { id: sessionId },
  data: { isRevoked: true },
});

// Revoke all other sessions
await prisma.session.updateMany({
  where: {
    userId,
    id: { not: currentSessionId },
    isRevoked: false,
  },
  data: { isRevoked: true },
});

// Revoke all sessions (password reset / account compromise)
await prisma.session.updateMany({
  where: { userId, isRevoked: false },
  data: { isRevoked: true },
});
```

---

## 3. Automated Cleanup of Expired Sessions

Expired sessions should periodically be purged from PostgreSQL to prevent table bloat. A BullMQ recurring cron job or daily query can execute:

```typescript
await prisma.session.deleteMany({
  where: {
    OR: [
      { expiresAt: { lt: new Date() } },
      { isRevoked: true, updatedAt: { lt: new Date(Date.now() - 30 * 86400000) } }, // Keep revoked for 30 days for audit
    ],
  },
});
```
