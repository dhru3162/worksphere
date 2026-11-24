import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma/prisma.service.js';
import { WorkspaceRole } from '../src/generated/prisma/enums.js';

describe('Workspaces Module (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let ownerToken: string;
  let memberToken: string;
  let outsiderToken: string;

  let ownerId: string;
  let memberId: string;
  let outsiderId: string;

  const testSuffix = Date.now().toString();
  const ownerEmail = `ws_owner_${testSuffix}@example.com`;
  const memberEmail = `ws_member_${testSuffix}@example.com`;
  const outsiderEmail = `ws_outsider_${testSuffix}@example.com`;
  const password = 'Password123!';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();
    prisma = app.get(PrismaService);

    const setupUser = async (name: string, email: string) => {
      const regRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ name, email, password });
      const id = regRes.body.data?.id;

      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password });
      const token = loginRes.body.data?.accessToken;

      return { id, token };
    };

    // Register & Login User 1 (Owner)
    const u1 = await setupUser('Workspace Owner', ownerEmail);
    ownerId = u1.id;
    ownerToken = u1.token;

    // Register & Login User 2 (Member / Admin)
    const u2 = await setupUser('Workspace Member', memberEmail);
    memberId = u2.id;
    memberToken = u2.token;

    // Register & Login User 3 (Outsider)
    const u3 = await setupUser('Workspace Outsider', outsiderEmail);
    outsiderId = u3.id;
    outsiderToken = u3.token;
  });

  afterAll(async () => {
    // Clean up test data
    if (prisma) {
      const ids = [ownerId, memberId, outsiderId].filter(Boolean);
      if (ids.length > 0) {
        await prisma.workspace.deleteMany({
          where: { ownerId: { in: ids } },
        });
        await prisma.user.deleteMany({
          where: { id: { in: ids } },
        });
      }
    }
    if (app) {
      await app.close();
    }
  });

  describe('POST /workspaces', () => {
    it('should fail with 401 when unauthenticated', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/workspaces')
        .send({ name: 'Unauthorized Workspace' });

      expect(res.status).toBe(401);
    });

    it('should fail with 400 when name is empty or too short', async () => {
      const res1 = await request(app.getHttpServer())
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: '' });
      expect(res1.status).toBe(400);

      const res2 = await request(app.getHttpServer())
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'A' });
      expect(res2.status).toBe(400);
    });

    it('should successfully create a workspace and register owner as member', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Core Engineering',
          description: 'Main product engineering workspace',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.name).toBe('Core Engineering');
      expect(res.body.data.description).toBe(
        'Main product engineering workspace',
      );
      expect(res.body.data.ownerId).toBe(ownerId);
      expect(res.body.data.userRole).toBe(WorkspaceRole.OWNER);
      expect(res.body.data.memberCount).toBe(1);

      // Verify in DB that owner is also in WorkspaceMember table
      const member = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: res.body.data.id,
            userId: ownerId,
          },
        },
      });
      expect(member).toBeDefined();
      expect(member?.role).toBe(WorkspaceRole.OWNER);
    });
  });

  describe('GET /workspaces', () => {
    it('should return workspaces the authenticated user belongs to', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);

      const found = res.body.data.find(
        (ws: { name: string }) => ws.name === 'Core Engineering',
      );
      expect(found).toBeDefined();
      expect(found.userRole).toBe(WorkspaceRole.OWNER);
    });

    it('should return empty list for outsider user with no workspaces', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/workspaces')
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(0);
    });
  });

  describe('GET /workspaces/:id', () => {
    let workspaceId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'Detail Test Workspace' });
      workspaceId = res.body.data.id;
    });

    it('should allow workspace owner to access workspace details', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(workspaceId);
      expect(res.body.data.name).toBe('Detail Test Workspace');
      expect(res.body.data.userRole).toBe(WorkspaceRole.OWNER);
    });

    it('should block non-member outsider with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should return 404 for non-existent workspace ID', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/workspaces/cmnonexistentworkspaceid000')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PATCH /workspaces/:id', () => {
    let workspaceId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'Pre-Update Workspace', description: 'Initial' });
      workspaceId = res.body.data.id;

      // Add member as MEMBER
      await prisma.workspaceMember.create({
        data: {
          workspaceId,
          userId: memberId,
          role: WorkspaceRole.MEMBER,
        },
      });
    });

    it('should block non-member outsider from updating with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({ name: 'Hacked Name' });

      expect(res.status).toBe(403);
    });

    it('should block regular MEMBER from updating with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'Member Attempt Update' });

      expect(res.status).toBe(403);
    });

    it('should allow ADMIN member to update workspace details', async () => {
      // Upgrade member to ADMIN
      await prisma.workspaceMember.update({
        where: {
          workspaceId_userId: {
            workspaceId,
            userId: memberId,
          },
        },
        data: { role: WorkspaceRole.ADMIN },
      });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          name: 'Updated by Admin',
          description: 'Admin adjusted description',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Updated by Admin');
      expect(res.body.data.description).toBe('Admin adjusted description');
    });

    it('should allow OWNER to update workspace details', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'Final Name by Owner' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Final Name by Owner');
    });
  });

  describe('DELETE /workspaces/:id', () => {
    let workspaceId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'Workspace to Delete' });
      workspaceId = res.body.data.id;

      // Add member as ADMIN
      await prisma.workspaceMember.create({
        data: {
          workspaceId,
          userId: memberId,
          role: WorkspaceRole.ADMIN,
        },
      });
    });

    it('should block ADMIN from deleting workspace with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(403);
    });

    it('should allow OWNER to delete workspace', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe('Workspace deleted successfully');

      // Verify deletion in database
      const check = await prisma.workspace.findUnique({
        where: { id: workspaceId },
      });
      expect(check).toBeNull();
    });

    it('should return 404 when attempting to delete already deleted workspace', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/workspaces/${workspaceId}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(404);
    });
  });
});
