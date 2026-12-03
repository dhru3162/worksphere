import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { EmailService } from '../../common/services/email.service.js';
import {
  InvitationStatus,
  WorkspaceRole,
} from '../../generated/prisma/enums.js';
import { outranks } from '../workspaces/workspace-role.util.js';
import {
  findInvalidCustomPermissions,
  resolvePermissions,
} from '../workspaces/workspace-permissions.js';
import type { WorkspaceMembership } from '../workspaces/workspace-access.service.js';
import type { CreateInvitationDto } from './dto/create-invitation.dto.js';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const invitationSelect = {
  id: true,
  email: true,
  role: true,
  customPermissions: true,
  permissions: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  invitedBy: { select: { id: true, name: true } },
} as const;

@Injectable()
export class WorkspaceInvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly email: EmailService,
  ) {}

  private view<
    T extends {
      role: WorkspaceRole;
      customPermissions: boolean;
      permissions: string[];
    },
  >(invitation: T) {
    const { permissions, customPermissions, ...rest } = invitation;
    return {
      ...rest,
      customPermissions,
      permissions: resolvePermissions(
        invitation.role,
        customPermissions,
        permissions,
      ),
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private buildInviteUrl(token: string): string {
    const base = this.config
      .getOrThrow<string>('FRONTEND_URL')
      .replace(/\/$/, '');
    return `${base}/invite?token=${encodeURIComponent(token)}`;
  }

  // ---------------------------------------------------------------- admin side

  async createInvitation(
    actor: WorkspaceMembership,
    dto: CreateInvitationDto,
    inviterName: string,
  ) {
    // Admins may only invite roles below their own; the owner may invite ADMIN.
    if (actor.role !== WorkspaceRole.OWNER && !outranks(actor.role, dto.role)) {
      throw new ForbiddenException(
        'You cannot invite someone with a role equal to or above your own',
      );
    }

    const custom = this.validateCustomAccess(actor, dto.role, dto.permissions);

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        memberships: {
          where: { workspaceId: actor.workspaceId },
          select: { id: true },
        },
      },
    });

    if (existingUser && existingUser.memberships.length > 0) {
      throw new ConflictException(
        'This user is already a member of the workspace',
      );
    }

    const workspace = await this.prisma.workspace.findUniqueOrThrow({
      where: { id: actor.workspaceId },
      select: { name: true },
    });

    const { invitation, token } = await this.issue(
      actor.workspaceId,
      actor.userId,
      dto.email,
      dto.role,
      custom,
    );

    const emailSent = await this.sendEmail(
      dto.email,
      workspace.name,
      inviterName,
      dto.role,
      token,
    );

    // The raw token only ever leaves the server here (and in the email).
    return {
      invitation: this.view(invitation),
      inviteUrl: this.buildInviteUrl(token),
      emailSent,
    };
  }

  async listPending(workspaceId: string) {
    const invitations = await this.prisma.workspaceInvitation.findMany({
      where: {
        workspaceId,
        status: InvitationStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
      select: invitationSelect,
      orderBy: { createdAt: 'desc' },
    });
    return invitations.map((inv) => this.view(inv));
  }

  async revoke(actor: WorkspaceMembership, invitationId: string) {
    const result = await this.prisma.workspaceInvitation.updateMany({
      where: {
        id: invitationId,
        workspaceId: actor.workspaceId,
        status: InvitationStatus.PENDING,
      },
      data: { status: InvitationStatus.REVOKED, respondedAt: new Date() },
    });

    if (result.count === 0) {
      throw new NotFoundException('Pending invitation not found');
    }

    return { message: 'Invitation revoked' };
  }

  async resend(
    actor: WorkspaceMembership,
    invitationId: string,
    inviterName: string,
  ) {
    const existing = await this.prisma.workspaceInvitation.findFirst({
      where: {
        id: invitationId,
        workspaceId: actor.workspaceId,
        status: InvitationStatus.PENDING,
      },
      include: { workspace: { select: { name: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Pending invitation not found');
    }

    const { invitation, token } = await this.issue(
      actor.workspaceId,
      actor.userId,
      existing.email,
      existing.role,
      {
        customPermissions: existing.customPermissions,
        permissions: existing.permissions,
      },
    );

    const emailSent = await this.sendEmail(
      existing.email,
      existing.workspace.name,
      inviterName,
      existing.role,
      token,
    );

    return {
      invitation: this.view(invitation),
      inviteUrl: this.buildInviteUrl(token),
      emailSent,
    };
  }

  // ------------------------------------------------------------- invitee side

  /** Public: lets the invite landing page show context before sign-in. */
  async preview(token: string) {
    const invitation = await this.findByToken(token);

    const state = this.effectiveStatus(invitation);

    return {
      status: state,
      email: invitation.email,
      role: invitation.role,
      permissions: resolvePermissions(
        invitation.role,
        invitation.customPermissions,
        invitation.permissions,
      ),
      workspaceName: invitation.workspace.name,
      inviterName: invitation.invitedBy.name,
      expiresAt: invitation.expiresAt,
    };
  }

  async accept(userId: string, userEmail: string, token: string) {
    const invitation = await this.findByToken(token);
    this.assertUsable(invitation);
    this.assertRecipient(invitation.email, userEmail);

    await this.prisma.$transaction(async (tx) => {
      // Atomic claim: only one concurrent request can flip PENDING -> ACCEPTED.
      const claimed = await tx.workspaceInvitation.updateMany({
        where: { id: invitation.id, status: InvitationStatus.PENDING },
        data: { status: InvitationStatus.ACCEPTED, respondedAt: new Date() },
      });

      if (claimed.count === 0) {
        throw new GoneException('This invitation has already been used');
      }

      await tx.workspaceMember.upsert({
        where: {
          workspaceId_userId: { workspaceId: invitation.workspaceId, userId },
        },
        create: {
          workspaceId: invitation.workspaceId,
          userId,
          role: invitation.role,
          customPermissions: invitation.customPermissions,
          permissions: invitation.permissions,
        },
        update: {},
      });
    });

    return {
      workspaceId: invitation.workspaceId,
      workspaceName: invitation.workspace.name,
      role: invitation.role,
    };
  }

  async decline(userEmail: string, token: string) {
    const invitation = await this.findByToken(token);
    this.assertUsable(invitation);
    this.assertRecipient(invitation.email, userEmail);

    await this.prisma.workspaceInvitation.updateMany({
      where: { id: invitation.id, status: InvitationStatus.PENDING },
      data: { status: InvitationStatus.DECLINED, respondedAt: new Date() },
    });

    return { message: 'Invitation declined' };
  }

  // ------------------------------------------------------------------ helpers

  private async issue(
    workspaceId: string,
    invitedById: string,
    email: string,
    role: WorkspaceRole,
    access: { customPermissions: boolean; permissions: string[] },
  ) {
    const token = randomBytes(32).toString('base64url');

    const invitation = await this.prisma.$transaction(async (tx) => {
      // One live invitation per (workspace, email): a new one supersedes the old.
      await tx.workspaceInvitation.updateMany({
        where: { workspaceId, email, status: InvitationStatus.PENDING },
        data: { status: InvitationStatus.REVOKED, respondedAt: new Date() },
      });

      return tx.workspaceInvitation.create({
        data: {
          workspaceId,
          email,
          role,
          customPermissions: access.customPermissions,
          permissions: access.permissions,
          invitedById,
          tokenHash: this.hashToken(token),
          expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
        },
        select: invitationSelect,
      });
    });

    return { invitation, token };
  }

  private async sendEmail(
    to: string,
    workspaceName: string,
    inviterName: string,
    role: WorkspaceRole,
    token: string,
  ): Promise<boolean> {
    try {
      await this.email.sendWorkspaceInvitationEmail(to, {
        workspaceName,
        inviterName,
        role,
        inviteUrl: this.buildInviteUrl(token),
      });
      return true;
    } catch {
      // Delivery problems must not block the invite: the admin still gets the link.
      return false;
    }
  }

  /**
   * Custom access is limited to customizable permissions, never applies to
   * admins, and cannot grant anything the inviter does not hold themselves.
   */
  private validateCustomAccess(
    actor: WorkspaceMembership,
    role: WorkspaceRole,
    requested?: string[],
  ): { customPermissions: boolean; permissions: string[] } {
    if (requested === undefined) {
      return { customPermissions: false, permissions: [] };
    }
    if (role === WorkspaceRole.ADMIN) {
      throw new BadRequestException('Admins always have full access');
    }

    const permissions = [...new Set(requested)];
    const invalid = findInvalidCustomPermissions(permissions);
    if (invalid.length > 0) {
      throw new BadRequestException(
        `These permissions cannot be customised: ${invalid.join(', ')}`,
      );
    }
    const notHeld = permissions.filter((p) => !actor.permissions.includes(p));
    if (notHeld.length > 0) {
      throw new ForbiddenException(
        `You cannot grant permissions you do not have: ${notHeld.join(', ')}`,
      );
    }

    return { customPermissions: true, permissions };
  }

  private async findByToken(token: string) {
    const invitation = await this.prisma.workspaceInvitation.findUnique({
      where: { tokenHash: this.hashToken(token) },
      include: {
        workspace: { select: { name: true } },
        invitedBy: { select: { name: true } },
      },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    return invitation;
  }

  private effectiveStatus(invitation: {
    status: InvitationStatus;
    expiresAt: Date;
  }): InvitationStatus {
    if (
      invitation.status === InvitationStatus.PENDING &&
      invitation.expiresAt.getTime() <= Date.now()
    ) {
      return InvitationStatus.EXPIRED;
    }
    return invitation.status;
  }

  private assertUsable(invitation: {
    status: InvitationStatus;
    expiresAt: Date;
  }) {
    const state = this.effectiveStatus(invitation);
    if (state === InvitationStatus.PENDING) return;

    const reason: Record<string, string> = {
      EXPIRED: 'This invitation has expired',
      REVOKED: 'This invitation was revoked',
      ACCEPTED: 'This invitation has already been used',
      DECLINED: 'This invitation was declined',
    };
    throw new GoneException(
      reason[state] ?? 'This invitation is no longer valid',
    );
  }

  private assertRecipient(invitedEmail: string, userEmail: string) {
    if (invitedEmail.toLowerCase() !== userEmail.toLowerCase()) {
      throw new ForbiddenException(
        'This invitation was sent to a different email address. Sign in with the invited email.',
      );
    }
  }
}
