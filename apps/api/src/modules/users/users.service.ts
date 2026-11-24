import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { SearchUsersDto } from './dto/search-users.dto.js';
import { PasswordService } from '../../common/services/password.service.js';
import { EmailService } from '../../common/services/email.service.js';
import { TokenService } from '../../common/services/token.service.js';
import { randomBytes, randomUUID } from 'crypto';
import { RequestEmailChangeDto } from './dto/request-email-change.dto.js';
import { DeactivateAccountDto } from './dto/deactivate-account.dto.js';
import { StorageService } from '../../infrastructure/storage/storage.service.js';
import { AppLoggerService } from '../../common/services/app-logger.service.js';
import { fileTypeFromBuffer } from 'file-type';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly emailService: EmailService,
    private readonly tokenService: TokenService,
    private readonly storageService: StorageService,
    private readonly logger: AppLoggerService,
  ) {}

  private async getAccessibleWorkspaceIds(userId: string) {
    const workspaces = await this.prisma.workspace.findMany({
      where: {
        OR: [
          { ownerId: userId },
          {
            members: {
              some: {
                userId,
              },
            },
          },
        ],
      },
      select: {
        id: true,
      },
    });

    return workspaces.map((workspace) => workspace.id);
  }

  private async withAvatarUrl<
    T extends { id: string; avatarUrl: string | null },
  >(profile: T): Promise<T> {
    if (!profile.avatarUrl) {
      return profile;
    }

    const key = this.extractStorageKey(profile.avatarUrl);
    if (!key) {
      return profile;
    }

    try {
      const signedUrl = await this.storageService.getSignedFileUrl(key, 86400); // 24 hours
      return {
        ...profile,
        avatarUrl: signedUrl,
      };
    } catch (error) {
      this.logger.warn(
        `Failed to generate signed avatar URL for key ${key}: ${error instanceof Error ? error.message : String(error)}`,
        UsersService.name,
      );
      return profile;
    }
  }

  private extractStorageKey(
    urlOrKey: string | null | undefined,
  ): string | null {
    if (!urlOrKey) return null;
    if (urlOrKey.startsWith('s3://')) {
      return urlOrKey.replace(/^s3:\/\/[^/]+\//, '');
    }
    if (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://')) {
      try {
        const parsed = new URL(urlOrKey);
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts[0] === this.storageService.getBucketName()) {
          return parts.slice(1).join('/');
        }
        return parts.join('/');
      } catch {
        return urlOrKey;
      }
    }
    return urlOrKey;
  }

  async getProfile(user: AuthenticatedUser) {
    const profile = await this.prisma.user.findUnique({
      where: {
        id: user.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('User profile not found');
    }

    return this.withAvatarUrl(profile);
  }

  async updateProfile(user: AuthenticatedUser, dto: UpdateProfileDto) {
    const data: {
      name?: string;
      bio?: string | null;
    } = {};

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }

    if (dto.bio !== undefined) {
      data.bio = dto.bio?.trim() || null;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        'At least one profile field must be provided',
      );
    }

    const profile = await this.prisma.user.update({
      where: {
        id: user.id,
      },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return this.withAvatarUrl(profile);
  }

  async getPublicProfile(targetUserId: string, currentUserId: string) {
    // Users can always access their own profile.
    const workspaceIds =
      targetUserId === currentUserId
        ? null
        : await this.getAccessibleWorkspaceIds(currentUserId);

    const profile = await this.prisma.user.findFirst({
      where: {
        id: targetUserId,

        ...(workspaceIds !== null && {
          OR: [
            {
              memberships: {
                some: {
                  workspaceId: {
                    in: workspaceIds,
                  },
                },
              },
            },
            {
              ownedWorkspaces: {
                some: {
                  id: {
                    in: workspaceIds,
                  },
                },
              },
            },
          ],
        }),
      },
      select: {
        id: true,
        name: true,
        bio: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('User profile not found');
    }

    return this.withAvatarUrl(profile);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    // Verify the current password.
    const isCurrentPasswordValid = await this.passwordService.verifyPassword(
      currentPassword,
      user.passwordHash,
    );

    if (!isCurrentPasswordValid) {
      throw new BadRequestException('Current password is incorrect.');
    }

    // Prevent users from reusing their current password.
    const isSamePassword = await this.passwordService.verifyPassword(
      newPassword,
      user.passwordHash,
    );

    if (isSamePassword) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    const newPasswordHash =
      await this.passwordService.hashPassword(newPassword);

    // Update password and invalidate all existing tokens atomically.
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          passwordHash: newPasswordHash,
          tokenVersion: {
            increment: 1,
          },
        },
      }),

      this.prisma.authSession.updateMany({
        where: {
          userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      }),
    ]);

    return {
      message:
        'Password changed successfully. Please log in again on all devices.',
    };
  }

  async searchUsers(dto: SearchUsersDto, currentUserId: string) {
    const { q, page, limit } = dto;

    const searchTerm = q.trim();

    if (searchTerm.length < 2) {
      throw new BadRequestException(
        'Search query must contain at least 2 characters',
      );
    }

    const workspaceIds = await this.getAccessibleWorkspaceIds(currentUserId);

    const where = {
      id: {
        not: currentUserId,
      },
      name: {
        contains: searchTerm,
        mode: 'insensitive' as const,
      },
      OR: [
        {
          memberships: {
            some: {
              workspaceId: {
                in: workspaceIds,
              },
            },
          },
        },
        {
          ownedWorkspaces: {
            some: {
              id: {
                in: workspaceIds,
              },
            },
          },
        },
      ],
    };

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          bio: true,
          avatarUrl: true,
        },
        orderBy: {
          name: 'asc',
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.prisma.user.count({ where }),
    ]);

    return {
      items: await Promise.all(users.map((user) => this.withAvatarUrl(user))),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async requestEmailChange(userId: string, dto: RequestEmailChangeDto) {
    const newEmail = dto.newEmail.trim().toLowerCase();

    // 1. Find the current user.
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        passwordHash: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    // 2. Verify the current password.
    const isPasswordValid = await this.passwordService.verifyPassword(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect.');
    }

    // 3. Prevent requesting the same email.
    if (newEmail === user.email.toLowerCase()) {
      throw new BadRequestException(
        'New email must be different from your current email.',
      );
    }

    // 4. Check whether another account already uses this email.
    const existingUser = await this.prisma.user.findUnique({
      where: { email: newEmail },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException('This email address is already registered.');
    }

    // 5. Generate a secure verification token.
    const verificationToken = randomBytes(32).toString('hex');
    const tokenHash = this.tokenService.hashToken(verificationToken);

    // 6. Set expiration to 30 minutes.
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    // 7. Replace any previous pending email-change request.
    await this.prisma.pendingEmailChange.upsert({
      where: {
        userId,
      },
      create: {
        userId,
        newEmail,
        tokenHash,
        expiresAt,
      },
      update: {
        newEmail,
        tokenHash,
        expiresAt,
        usedAt: null,
      },
    });

    // 8. Send verification email.
    try {
      await this.emailService.sendEmailChangeVerificationEmail(
        newEmail,
        verificationToken,
      );
    } catch {
      // Remove the pending request if email delivery fails.
      await this.prisma.pendingEmailChange.deleteMany({
        where: {
          userId,
          tokenHash,
        },
      });

      throw new BadRequestException(
        'Unable to send verification email. Please try again.',
      );
    }

    return {
      message: 'Verification email sent. Please check your new email address.',
      expiresAt,
    };
  }

  async verifyEmailChange(token: string) {
    const tokenHash = this.tokenService.hashToken(token);
    const now = new Date();

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        // 1. Find a valid, unused verification request.
        const pendingChange = await tx.pendingEmailChange.findUnique({
          where: {
            tokenHash,
          },
        });

        if (
          !pendingChange ||
          pendingChange.usedAt !== null ||
          pendingChange.expiresAt <= now
        ) {
          throw new BadRequestException(
            'Invalid or expired email verification token.',
          );
        }

        // 2. Atomically mark the token as used.
        // This prevents the same token from being used twice.
        const claimed = await tx.pendingEmailChange.updateMany({
          where: {
            id: pendingChange.id,
            tokenHash,
            usedAt: null,
            expiresAt: {
              gt: now,
            },
          },
          data: {
            usedAt: now,
          },
        });

        if (claimed.count !== 1) {
          throw new BadRequestException(
            'Invalid or expired email verification token.',
          );
        }

        // 3. Update the user's email.
        // The unique email constraint protects against duplicate addresses.
        await tx.user.update({
          where: {
            id: pendingChange.userId,
          },
          data: {
            email: pendingChange.newEmail,
            tokenVersion: {
              increment: 1,
            },
          },
        });

        // 4. Revoke all existing sessions.
        await tx.authSession.updateMany({
          where: {
            userId: pendingChange.userId,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });

        return {
          email: pendingChange.newEmail,
        };
      });

      return {
        message: 'Email address changed successfully. Please log in again.',
        email: result.email,
      };
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This email address is already registered.',
        );
      }

      throw error;
    }
  }

  async deactivateAccount(userId: string, dto: DeactivateAccountDto) {
    // 1. Retrieve the user and password hash.
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        isActive: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (!user.isActive) {
      throw new BadRequestException('Account is already deactivated.');
    }

    // 2. Verify the current password.
    const isPasswordValid = await this.passwordService.verifyPassword(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect.');
    }

    // 3. Deactivate account and revoke all sessions atomically.
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          tokenVersion: {
            increment: 1,
          },
        },
      }),

      this.prisma.authSession.updateMany({
        where: {
          userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      }),

      this.prisma.pendingEmailChange.deleteMany({
        where: { userId },
      }),
    ]);

    return {
      message: 'Your account has been deactivated successfully.',
    };
  }

  async uploadAvatar(userId: string, file?: Express.Multer.File) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Please select an image.');
    }

    const maxSize = 5 * 1024 * 1024;

    if (file.size > maxSize) {
      throw new BadRequestException('Image size must not exceed 5 MB.');
    }

    const detectedType = await fileTypeFromBuffer(file.buffer);

    const allowedTypes: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };

    if (!detectedType || !allowedTypes[detectedType.mime]) {
      throw new BadRequestException(
        'Only JPEG, PNG and WebP images are allowed.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const key = `avatars/${userId}/${randomUUID()}.${allowedTypes[detectedType.mime]}`;

    await this.storageService.uploadFile(key, file.buffer, detectedType.mime);

    const permanentUrl = this.storageService.getPermanentUrl(key);
    let updatedUser;

    try {
      updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: permanentUrl },
        select: {
          id: true,
          name: true,
          email: true,
          bio: true,
          avatarUrl: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      await this.storageService.deleteFile(key).catch(() => undefined);
      throw error;
    }

    // Remove the previous image after the database points to the new one.
    const previousKey = this.extractStorageKey(user.avatarUrl);
    if (previousKey?.startsWith(`avatars/${userId}/`)) {
      try {
        await this.storageService.deleteFile(previousKey);
      } catch (error) {
        this.logger.warn(
          `Previous avatar could not be deleted for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
          UsersService.name,
        );
      }
    }

    return this.withAvatarUrl(updatedUser);
  }

  async removeAvatar(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null },
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const previousKey = this.extractStorageKey(user.avatarUrl);
    if (previousKey?.startsWith(`avatars/${userId}/`)) {
      try {
        await this.storageService.deleteFile(previousKey);
      } catch (error) {
        this.logger.warn(
          `Avatar could not be deleted from storage for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
          UsersService.name,
        );
      }
    }

    return this.withAvatarUrl(updatedUser);
  }
}
