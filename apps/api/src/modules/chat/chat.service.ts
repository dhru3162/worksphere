import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import type {
  ChatMention,
  ChatReactionKind,
  ChatReactionSummary,
} from '@repo/types/chat';
import {
  ChatAttachmentsService,
  type ChatAttachment,
} from './chat-attachments.service.js';
import { Model, Types } from 'mongoose';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { AvatarUrlService } from '../../infrastructure/storage/avatar-url.service.js';
import {
  ChatMessage,
  type ChatMessageDocument,
} from '../../database/mongodb/schemas/chat-message.schema.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { ChatKind } from '../../generated/prisma/enums.js';
import { ChatChannelMember } from '../../database/mongodb/schemas/chat-channel-member.schema.js';
import { WorkspaceAccessService } from '../workspaces/workspace-access.service.js';
import { ChatConversationPhotosService } from './chat-conversation-photos.service.js';
import { ChatReactionsService } from './chat-reactions.service.js';
import {
  MAX_CHAT_TEXT_LENGTH,
  type CreateConversationDto,
  type ChatConversationQueryDto,
  type SendChatMessageDto,
  type UploadChatMessageDto,
} from './chat.dto.js';

const pageSize = 50;
const managedKinds: ChatKind[] = ['GROUP', 'PUBLIC', 'PRIVATE'];
const rosterPageSize = 50;
const recentPageSize = 40;
const resultPageSize = 25;
const include = {
  project: { select: { id: true, name: true } },
  members: {
    select: {
      userId: true,
      lastReadKey: true,
      user: { select: { name: true } },
    },
  },
} as const;

const includeForViewer = (userId: string) => ({
  ...include,
  members: {
    ...include.members,
    where: {
      OR: [{ userId }, { conversation: { kind: { not: 'PUBLIC' as const } } }],
    },
  },
});

function isUniqueViolation(error: unknown, code: string | number) {
  return (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === code
  );
}

function parseTimeCursor(value: string, idPattern: RegExp) {
  const at = new Date(value.slice(0, 24));
  const id = value.slice(25);
  if (
    value[24] !== ':' ||
    !Number.isFinite(at.getTime()) ||
    at.toISOString() !== value.slice(0, 24) ||
    !idPattern.test(id)
  )
    throw new BadRequestException('Invalid page cursor');
  return { at, id };
}

@Injectable()
export class ChatService implements OnModuleInit {
  private readonly logger = new Logger(ChatService.name);
  private readonly textLimit: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: WorkspaceAccessService,
    private readonly avatars: AvatarUrlService,
    config: ConfigService,
    private readonly attachments: ChatAttachmentsService,
    private readonly photos: ChatConversationPhotosService,
    private readonly reactions: ChatReactionsService,
    @InjectModel(ChatMessage.name)
    private readonly messages: Model<ChatMessage>,
    @InjectModel(ChatChannelMember.name)
    private readonly channelMembers: Model<ChatChannelMember>,
  ) {
    this.textLimit = Number(
      config.get('CHAT_MAX_TEXT_LENGTH') ?? MAX_CHAT_TEXT_LENGTH,
    );
    if (
      !Number.isSafeInteger(this.textLimit) ||
      this.textLimit < 1 ||
      this.textLimit > MAX_CHAT_TEXT_LENGTH
    ) {
      throw new Error('Invalid CHAT_MAX_TEXT_LENGTH');
    }
  }

  private validateContent(content: string) {
    if (content.includes('\u0000')) {
      throw new BadRequestException('Message contains invalid characters');
    }
    if (content.length > this.textLimit) {
      throw new BadRequestException(
        `Message cannot exceed ${this.textLimit} characters`,
      );
    }
  }

  async onModuleInit() {
    await Promise.all([
      this.messages.createIndexes(),
      this.channelMembers.createIndexes(),
    ]);
  }

  private workspacePeople(workspaceId: string): Prisma.UserWhereInput {
    return {
      isActive: true,
      OR: [
        { memberships: { some: { workspaceId } } },
        { ownedWorkspaces: { some: { id: workspaceId } } },
      ],
    };
  }

  private canManage(
    chat: { kind: ChatKind; ownerId: string },
    userId: string,
    role: string,
  ) {
    return (
      managedKinds.includes(chat.kind) &&
      (chat.ownerId === userId || role === 'OWNER' || role === 'ADMIN')
    );
  }

  private visibleTo(userId: string): Prisma.ChatConversationWhereInput {
    return {
      OR: [
        { kind: 'PUBLIC' },
        {
          kind: 'PROJECT',
          project: {
            OR: [{ createdById: userId }, { members: { some: { userId } } }],
          },
        },
        {
          kind: { in: ['DIRECT', 'GROUP', 'PRIVATE'] },
          members: { some: { userId } },
        },
      ],
    };
  }

  async conversation(workspaceId: string, id: string, userId: string) {
    await this.access.getMembership(userId, workspaceId);
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id, workspaceId, ...this.visibleTo(userId) },
      include: includeForViewer(userId),
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    return conversation;
  }

  async canWatch(workspaceId: string, id: string, userId: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id, workspaceId, ...this.visibleTo(userId) },
      select: { id: true },
    });
    return !!conversation;
  }

  async list(
    workspaceId: string,
    userId: string,
    { after, search, recent, ids }: ChatConversationQueryDto,
  ) {
    const { role } = await this.access.getMembership(userId, workspaceId);
    const query: Prisma.ChatConversationWhereInput[] = [];
    const term = search?.trim();
    if (term) {
      const name = { contains: term, mode: 'insensitive' as const };
      query.push({
        OR: [
          { name },
          { project: { name } },
          {
            kind: 'DIRECT',
            members: { some: { userId: { not: userId }, user: { name } } },
          },
        ],
      });
    }
    if (ids) {
      query.push({ id: { in: ids.split(',') } });
    } else if (after && recent) {
      const cursor = parseTimeCursor(after, /^[a-z0-9]{1,64}$/i);
      query.push({
        OR: [
          { updatedAt: { lt: cursor.at } },
          { updatedAt: cursor.at, id: { lt: cursor.id } },
        ],
      });
    } else if (after) {
      query.push({ id: { gt: after } });
    }
    const limit = recent ? recentPageSize : 100;
    const rows = await this.prisma.chatConversation.findMany({
      where: {
        workspaceId,
        ...this.visibleTo(userId),
        AND: query,
      },
      include: includeForViewer(userId),
      orderBy: recent ? [{ updatedAt: 'desc' }, { id: 'desc' }] : { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    const [counts, previews, photoVersions] = await Promise.all([
      this.countUnread(
        page.map((row) => ({
          id: row.id,
          lastReadKey: row.members.find((member) => member.userId === userId)
            ?.lastReadKey,
        })),
        userId,
      ),
      this.latestMessages(page.map(({ id }) => id)),
      this.photos.versions(
        workspaceId,
        page
          .filter(({ kind }) => managedKinds.includes(kind))
          .map(({ id }) => id),
      ),
    ]);
    return {
      items: page.map((row) => ({
        ...row,
        canManage: this.canManage(row, userId, role),
        unreadCount: counts.get(row.id)?.count ?? 0,
        mentionCount: counts.get(row.id)?.mentions ?? 0,
        latestMessage: previews.get(row.id) ?? null,
        photoVersion: photoVersions.get(row.id) ?? null,
      })),
      nextCursor:
        !ids && last && rows.length > limit
          ? recent
            ? last.updatedAt.toISOString() + ':' + last.id
            : last.id
          : null,
    };
  }

  private async latestMessages(conversationIds: string[]) {
    type Preview = {
      senderId: string;
      createdAt: Date;
      text: string;
      kind: 'text' | 'attachment' | 'deleted';
    };
    if (!conversationIds.length) return new Map<string, Preview>();

    const rows = await this.messages
      .aggregate<{ _id: string; preview: Preview }>([
        { $match: { conversationId: { $in: conversationIds } } },
        { $sort: { conversationId: 1, createdAt: -1, _id: -1 } },
        {
          $group: {
            _id: '$conversationId',
            senderId: { $first: '$senderId' },
            createdAt: { $first: '$createdAt' },
            content: { $first: '$content' },
            deletedAt: { $first: '$deletedAt' },
          },
        },
        {
          $project: {
            preview: {
              senderId: '$senderId',
              createdAt: '$createdAt',
              text: {
                $cond: [
                  '$deletedAt',
                  '',
                  { $substrCP: [{ $ifNull: ['$content', ''] }, 0, 160] },
                ],
              },
              kind: {
                $cond: [
                  '$deletedAt',
                  'deleted',
                  {
                    $cond: [
                      { $eq: [{ $ifNull: ['$content', ''] }, ''] },
                      'attachment',
                      'text',
                    ],
                  },
                ],
              },
            },
          },
        },
      ])
      .exec();
    return new Map(rows.map(({ _id, preview }) => [_id, preview]));
  }

  private async countUnread(
    scope: { id: string; lastReadKey?: string | null }[],
    userId: string,
  ) {
    type Counts = { count: number; mentions: number };
    if (!scope.length) return new Map<string, Counts>();
    const rows = await this.messages
      .aggregate<{ _id: string } & Counts>([
        {
          $match: {
            senderId: { $ne: userId },
            deletedAt: null,
            $or: scope.map(({ id, lastReadKey }) => {
              if (!lastReadKey) return { conversationId: id };
              const createdAt = new Date(lastReadKey.slice(0, 24));
              const objectId = new Types.ObjectId(lastReadKey.slice(25));
              return {
                conversationId: id,
                $or: [
                  { createdAt: { $gt: createdAt } },
                  { createdAt, _id: { $gt: objectId } },
                ],
              };
            }),
          },
        },
        {
          $group: {
            _id: '$conversationId',
            count: { $sum: 1 },
            mentions: {
              $sum: {
                $cond: [
                  { $in: [userId, { $ifNull: ['$mentions.userId', []] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ])
      .exec();
    return new Map(
      rows.map(({ _id, count, mentions }) => [_id, { count, mentions }]),
    );
  }

  async unread(workspaceId: string, userId: string) {
    await this.access.getMembership(userId, workspaceId);
    let after: string | undefined;
    let count = 0;
    let mentions = 0;
    do {
      const rows: { id: string; members: { lastReadKey: string | null }[] }[] =
        await this.prisma.chatConversation.findMany({
          where: {
            workspaceId,
            ...this.visibleTo(userId),
            ...(after ? { id: { gt: after } } : {}),
          },
          select: {
            id: true,
            members: { where: { userId }, select: { lastReadKey: true } },
          },
          orderBy: { id: 'asc' },
          take: 100,
        });
      const counts = await this.countUnread(
        rows.map((row) => ({
          id: row.id,
          lastReadKey: row.members[0]?.lastReadKey,
        })),
        userId,
      );
      for (const value of counts.values()) {
        count += value.count;
        mentions += value.mentions;
      }
      after = rows.length === 100 ? rows.at(-1)?.id : undefined;
    } while (after);
    return { count, mentions };
  }

  async directory(workspaceId: string, userId: string, search?: string) {
    await this.access.getMembership(userId, workspaceId);
    const term = search?.trim();
    const filter = term
      ? { name: { contains: term, mode: 'insensitive' as const } }
      : {};
    const [users, projects] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          ...this.workspacePeople(workspaceId),
          id: { not: userId },
          ...filter,
        },
        select: { id: true, name: true, avatarUrl: true },
        orderBy: { name: 'asc' },
        ...(term ? { take: 12 } : {}),
      }),
      this.prisma.project.findMany({
        where: {
          workspaceId,
          ...filter,
          OR: [{ createdById: userId }, { members: { some: { userId } } }],
        },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
        ...(term ? { take: 12 } : {}),
      }),
    ]);
    return {
      users: await Promise.all(
        users.map(async ({ id, name, avatarUrl }) => ({
          id,
          name,
          avatarUrl: await this.avatars.resolve(avatarUrl),
        })),
      ),
      projects,
    };
  }

  private async assertMembers(workspaceId: string, ids: string[]) {
    if (!ids.length) return;
    const count = await this.prisma.user.count({
      where: {
        ...this.workspacePeople(workspaceId),
        id: { in: ids },
      },
    });
    if (count !== ids.length)
      throw new BadRequestException('Select active workspace members');
  }

  async create(
    workspaceId: string,
    userId: string,
    dto: CreateConversationDto,
  ) {
    const actor = await this.access.getMembership(userId, workspaceId);
    const ids = [...new Set(dto.memberIds ?? [])].filter((id) => id !== userId);
    const name = dto.name?.trim();
    const base = { workspaceId, ownerId: userId };
    if (dto.kind === 'PROJECT') {
      const project =
        dto.projectId &&
        (await this.prisma.project.findFirst({
          where: {
            id: dto.projectId,
            workspaceId,
            OR: [{ createdById: userId }, { members: { some: { userId } } }],
          },
          select: { id: true },
        }));
      if (!project) throw new NotFoundException('Project not found');
      const where = { projectId: project.id };
      try {
        return await this.prisma.chatConversation.upsert({
          where,
          update: {},
          create: { ...base, kind: 'PROJECT', projectId: project.id },
          include,
        });
      } catch (error) {
        if (!isUniqueViolation(error, 'P2002')) throw error;
        return this.prisma.chatConversation.findUniqueOrThrow({
          where,
          include,
        });
      }
    }

    if (
      (dto.kind === 'PUBLIC' || dto.kind === 'PRIVATE') &&
      !['OWNER', 'ADMIN'].includes(actor.role)
    ) {
      throw new ForbiddenException(
        'Only workspace owners and admins can create channels',
      );
    }
    if (dto.kind === 'DIRECT' && ids.length !== 1)
      throw new BadRequestException('Select one member');
    if (dto.kind !== 'DIRECT' && !name)
      throw new BadRequestException('Enter a conversation name');
    if (dto.kind === 'GROUP' && !ids.length)
      throw new BadRequestException('Select at least one member');
    await this.assertMembers(workspaceId, ids);

    const data = {
      ...base,
      kind: dto.kind,
      name: dto.kind === 'DIRECT' ? null : name,
      members: { create: [userId, ...ids].map((id) => ({ userId: id })) },
    };
    if (dto.kind !== 'DIRECT')
      return this.prisma.chatConversation.create({ data, include });

    const directKey = [userId, ...ids].sort().join(':');
    try {
      return await this.prisma.chatConversation.create({
        data: { ...data, directKey },
        include,
      });
    } catch (error) {
      if (!isUniqueViolation(error, 'P2002')) throw error;
      return this.prisma.chatConversation.findUniqueOrThrow({
        where: { workspaceId_directKey: { workspaceId, directKey } },
        include,
      });
    }
  }

  async changeMember(
    workspaceId: string,
    id: string,
    actor: string,
    userId: string,
    add: boolean,
  ) {
    const chat = await this.manageConversation(workspaceId, id, actor);
    if (userId === chat.ownerId || (userId === actor && !add))
      throw new ForbiddenException(
        'You cannot remove yourself or change the conversation owner’s membership',
      );
    if (chat.kind === 'PUBLIC') {
      const scope = { conversationId: id, userId };
      if (add) {
        await this.assertMembers(workspaceId, [userId]);
        await this.channelMembers
          .updateOne(scope, { $setOnInsert: scope }, { upsert: true })
          .exec();
      } else {
        await this.channelMembers.deleteOne(scope).exec();
      }
      return { kind: chat.kind, members: [] };
    }
    if (add) {
      await this.assertMembers(workspaceId, [userId]);
      await this.prisma.chatMember.upsert({
        where: { conversationId_userId: { conversationId: id, userId } },
        update: {},
        create: { conversationId: id, userId },
      });
    } else {
      const removed = await this.prisma.chatMember.deleteMany({
        where: { conversationId: id, userId },
      });
      if (!removed.count) throw new NotFoundException('Member not found');
    }
    return this.conversation(workspaceId, id, actor);
  }

  private async conversationScope(
    workspaceId: string,
    id: string,
    userId: string,
  ) {
    const { role } = await this.access.getMembership(userId, workspaceId);
    const chat = await this.prisma.chatConversation.findFirst({
      where: { id, workspaceId, ...this.visibleTo(userId) },
      select: { ownerId: true, kind: true, projectId: true },
    });
    if (!chat) throw new NotFoundException('Conversation not found');
    return { ...chat, role };
  }

  async manageConversation(workspaceId: string, id: string, userId: string) {
    const chat = await this.conversationScope(workspaceId, id, userId);
    if (!managedKinds.includes(chat.kind)) {
      throw new BadRequestException('Only groups and channels can be edited');
    }
    if (!this.canManage(chat, userId, chat.role)) {
      throw new ForbiddenException(
        'Only the conversation owner or a workspace admin can manage this conversation',
      );
    }
    return chat;
  }

  async rename(workspaceId: string, id: string, userId: string, name: string) {
    await this.manageConversation(workspaceId, id, userId);
    const updated = { name: name.trim() };
    const result = await this.prisma.chatConversation.updateMany({
      where: { id, workspaceId, kind: { in: managedKinds } },
      data: updated,
    });
    if (!result.count) throw new NotFoundException('Conversation not found');
    return updated;
  }

  async readPhoto(
    workspaceId: string,
    id: string,
    userId: string,
    version: string,
  ) {
    await this.access.getMembership(userId, workspaceId);
    if (!(await this.canWatch(workspaceId, id, userId))) {
      throw new NotFoundException('Conversation not found');
    }
    return this.photos.get(workspaceId, id, version);
  }

  async replacePhoto(
    workspaceId: string,
    id: string,
    userId: string,
    file?: Express.Multer.File,
  ) {
    await this.manageConversation(workspaceId, id, userId);
    return { photoVersion: await this.photos.replace(workspaceId, id, file) };
  }

  async removePhoto(workspaceId: string, id: string, userId: string) {
    await this.manageConversation(workspaceId, id, userId);
    await this.photos.remove(workspaceId, id);
    return { photoVersion: null };
  }

  async publicRoster(
    workspaceId: string,
    id: string,
    userId: string,
    after?: string,
  ) {
    const chat = await this.conversationScope(workspaceId, id, userId);
    if (chat.kind !== 'PUBLIC')
      throw new BadRequestException('This roster is for public channels');
    const rows = await this.channelMembers
      .find({
        conversationId: id,
        ...(after ? { userId: { $gt: after } } : {}),
      })
      .select({ userId: 1, _id: 0 })
      .sort({ userId: 1 })
      .limit(rosterPageSize + 1)
      .lean()
      .exec();
    const page = rows.slice(0, rosterPageSize);
    const ids = page.map(({ userId }) => userId);
    if (!after) ids.unshift(chat.ownerId);
    const people = await this.prisma.user.findMany({
      where: { ...this.workspacePeople(workspaceId), id: { in: ids } },
      select: { id: true, name: true },
    });
    const byId = new Map(people.map((person) => [person.id, person]));
    return {
      items: ids.flatMap((id) => {
        const user = byId.get(id);
        return user
          ? [{ userId: id, lastReadKey: null, user: { name: user.name } }]
          : [];
      }),
      nextCursor:
        rows.length > rosterPageSize ? (page.at(-1)?.userId ?? null) : null,
    };
  }

  private conversationPeople(
    workspaceId: string,
    id: string,
    chat: { kind: ChatKind; projectId: string | null },
  ): Prisma.UserWhereInput {
    const workspace = this.workspacePeople(workspaceId);
    if (chat.kind === 'PUBLIC') return workspace;
    if (chat.kind === 'PROJECT' && chat.projectId) {
      return {
        AND: [
          workspace,
          {
            OR: [
              { createdProjects: { some: { id: chat.projectId } } },
              { projectMembers: { some: { projectId: chat.projectId } } },
            ],
          },
        ],
      };
    }
    return { ...workspace, chatMemberships: { some: { conversationId: id } } };
  }

  async people(
    workspaceId: string,
    id: string,
    userId: string,
    search?: string,
  ) {
    const chat = await this.conversationScope(workspaceId, id, userId);
    const people = await this.prisma.user.findMany({
      where: {
        ...this.conversationPeople(workspaceId, id, chat),
        id: { not: userId },
        ...(search?.trim()
          ? { name: { contains: search.trim(), mode: 'insensitive' } }
          : {}),
      },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 12,
    });
    if (chat.kind !== 'PUBLIC') return people;
    const roster = await this.channelMembers
      .find({
        conversationId: id,
        userId: { $in: people.map(({ id }) => id) },
      })
      .select({ userId: 1, _id: 0 })
      .lean()
      .exec();
    const members = new Set([
      chat.ownerId,
      ...roster.map(({ userId }) => userId),
    ]);
    return people.map((person) => ({
      ...person,
      inRoster: members.has(person.id),
    }));
  }

  private async validateMentions(
    workspaceId: string,
    id: string,
    senderId: string,
    chat: { kind: ChatKind; projectId: string | null },
    content: string,
    mentions: ChatMention[] = [],
    previous?: Pick<ChatMessage, 'content' | 'mentions'>,
  ) {
    if (!mentions.length) return [];
    const sorted = [...mentions].sort((a, b) => a.start - b.start);
    const labelOf = (text: string, mention: ChatMention) =>
      text.slice(mention.start, mention.start + mention.length);
    const original = new Set(
      (previous?.mentions ?? []).map((mention) =>
        JSON.stringify([
          mention.userId,
          labelOf(previous?.content ?? '', mention),
        ]),
      ),
    );
    const isRetained = (mention: ChatMention) =>
      original.has(JSON.stringify([mention.userId, labelOf(content, mention)]));
    const newIds = [
      ...new Set(
        sorted
          .filter((mention) => !isRetained(mention))
          .map(({ userId }) => userId),
      ),
    ];
    const people = newIds.length
      ? await this.prisma.user.findMany({
          where: {
            ...this.conversationPeople(workspaceId, id, chat),
            id: {
              in: newIds,
              not: senderId,
            },
          },
          select: { id: true, name: true },
        })
      : [];
    const names = new Map(
      people.map(({ id, name }) => [id, name.trim().replace(/\s+/gu, ' ')]),
    );
    let end = 0;
    for (const mention of sorted) {
      const name = names.get(mention.userId);
      const nextEnd = mention.start + mention.length;
      if (
        mention.start < end ||
        nextEnd > content.length ||
        (!isRetained(mention) &&
          (!name || labelOf(content, mention) !== `@${name}`))
      ) {
        throw new BadRequestException(
          'A mentioned person or name changed. Select the mention again.',
        );
      }
      end = nextEnd;
    }
    return sorted;
  }

  private message(
    row: ChatMessageDocument,
    reactions: ChatReactionSummary[] = [],
  ) {
    return {
      id: row.id as string,
      conversationId: row.conversationId,
      senderId: row.senderId,
      content: row.deletedAt ? '' : row.content,
      mentions: row.deletedAt
        ? []
        : (row.mentions ?? []).map(({ userId, start, length }) => ({
            userId,
            start,
            length,
          })),
      attachments: row.deletedAt
        ? []
        : (row.attachments ?? []).flatMap(
            ({ id, key, fileName, mimeType, size, preview }) =>
              id && key ? [{ id, fileName, mimeType, size, preview }] : [],
          ),
      replyTo: row.replyTo ?? null,
      reactions: row.deletedAt ? [] : reactions,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      deletedAt: row.deletedAt?.toISOString() ?? null,
      pin:
        !row.deletedAt && row.pinnedAt && row.pinnedById
          ? { at: row.pinnedAt.toISOString(), userId: row.pinnedById }
          : null,
    };
  }

  private async findMessage(conversationId: string, id: string) {
    if (!/^[a-f0-9]{24}$/i.test(id))
      throw new BadRequestException('Invalid message ID');
    const row = await this.messages.findOne({ conversationId, _id: id }).exec();
    if (!row) throw new NotFoundException('Message not found');
    return row;
  }

  async reactionUpdates(
    workspaceId: string,
    id: string,
    userId: string,
    ids: string[],
  ) {
    await this.conversationScope(workspaceId, id, userId);
    const rows = await this.messages
      .find({ conversationId: id, _id: { $in: ids }, deletedAt: null })
      .select('_id')
      .exec();
    const messageIds = rows.map((row) => row._id.toHexString());
    const summaries = await this.reactions.summaries(id, messageIds, userId);
    return messageIds.map((messageId) => ({
      messageId,
      reactions: summaries.get(messageId) ?? [],
    }));
  }

  async setReaction(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
    kind: ChatReactionKind,
    active: boolean,
    onChanged: (messageId: string) => void,
  ) {
    await this.conversationScope(workspaceId, id, userId);
    const message = await this.findMessage(id, messageId);
    if (message.deletedAt) throw new NotFoundException('Message was deleted');
    const canonicalId = message._id.toHexString();
    const changed = await this.reactions.set(
      id,
      canonicalId,
      userId,
      kind,
      active,
    );
    if (changed) onChanged(canonicalId);
    const summaries = await this.reactions.summaries(id, [canonicalId], userId);
    return {
      messageId: canonicalId,
      reactions: summaries.get(canonicalId) ?? [],
    };
  }

  private async messageWithReactions(row: ChatMessageDocument, userId: string) {
    if (row.deletedAt) return this.message(row);
    const messageId = row._id.toHexString();
    const summaries = await this.reactions.summaries(
      row.conversationId,
      [messageId],
      userId,
    );
    return this.message(row, summaries.get(messageId));
  }

  async history(
    workspaceId: string,
    id: string,
    userId: string,
    before?: string,
  ) {
    await this.conversation(workspaceId, id, userId);
    const cursor = before ? await this.findMessage(id, before) : null;
    const rows = await this.messages
      .find({
        conversationId: id,
        ...(cursor
          ? {
              $or: [
                { createdAt: { $lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, _id: { $lt: cursor._id } },
              ],
            }
          : {}),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(pageSize + 1)
      .exec();
    const page = rows.slice(0, pageSize);
    return this.messageResults(
      id,
      userId,
      page,
      rows.length > pageSize ? (page.at(-1)?.id as string) : null,
    );
  }

  private async messageResults(
    conversationId: string,
    userId: string,
    rows: ChatMessageDocument[],
    nextCursor: string | null,
    excerptQuery?: string,
  ) {
    const ids = new Set(
      rows.flatMap((row) =>
        row.pinnedById ? [row.senderId, row.pinnedById] : [row.senderId],
      ),
    );
    const [senders, reactions] = await Promise.all([
      ids.size
        ? this.prisma.user.findMany({
            where: { id: { in: [...ids] } },
            select: { id: true, name: true },
          })
        : [],
      this.reactions.summaries(
        conversationId,
        rows.flatMap((row) => (row.deletedAt ? [] : [row._id.toHexString()])),
        userId,
      ),
    ]);
    return {
      items: rows.map((row) => {
        const message = this.message(row, reactions.get(row._id.toHexString()));
        if (excerptQuery === undefined) return message;
        const lower = message.content.toLowerCase();
        const token = excerptQuery
          .toLowerCase()
          .match(/[\p{L}\p{N}]+/gu)
          ?.find((word) => lower.includes(word));
        const index = token ? lower.indexOf(token) : 0;
        let start = Math.min(
          Math.max(0, index - 80),
          Math.max(0, message.content.length - 480),
        );
        if (/[\uDC00-\uDFFF]/u.test(message.content[start] ?? '')) start--;
        let end = Math.min(start + 480, message.content.length);
        if (/[\uD800-\uDBFF]/u.test(message.content[end - 1] ?? '')) end--;
        const prefix = start ? '… ' : '';
        return {
          ...message,
          content:
            prefix +
            message.content.slice(start, end) +
            (end < message.content.length ? ' …' : ''),
          mentions: message.mentions.flatMap((mention) =>
            mention.start >= start && mention.start + mention.length <= end
              ? [{ ...mention, start: mention.start - start + prefix.length }]
              : [],
          ),
          attachments: message.attachments.map(
            ({ id, fileName, mimeType, size }) => ({
              id,
              fileName,
              mimeType,
              size,
            }),
          ),
        };
      }),
      senders,
      nextCursor,
    };
  }

  async searchMessages(
    workspaceId: string,
    id: string,
    userId: string,
    q: string,
    before?: string,
  ) {
    await this.conversationScope(workspaceId, id, userId);
    const cursor = before ? await this.findMessage(id, before) : null;
    const rows = await this.messages
      .find({
        conversationId: id,
        deletedAt: null,
        $text: { $search: q.trim() },
        ...(cursor
          ? {
              $or: [
                { createdAt: { $lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, _id: { $lt: cursor._id } },
              ],
            }
          : {}),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(resultPageSize + 1)
      .maxTimeMS(3000)
      .exec();
    const page = rows.slice(0, resultPageSize);
    return this.messageResults(
      id,
      userId,
      page,
      rows.length > resultPageSize ? (page.at(-1)?.id as string) : null,
      q,
    );
  }

  async messageContext(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
  ) {
    await this.conversationScope(workspaceId, id, userId);
    const anchor = await this.findMessage(id, messageId);
    const [before, after] = await Promise.all([
      this.messages
        .find({
          conversationId: id,
          $or: [
            { createdAt: { $lt: anchor.createdAt } },
            { createdAt: anchor.createdAt, _id: { $lt: anchor._id } },
          ],
        })
        .sort({ createdAt: -1, _id: -1 })
        .limit(8)
        .exec(),
      this.messages
        .find({
          conversationId: id,
          $or: [
            { createdAt: { $gt: anchor.createdAt } },
            { createdAt: anchor.createdAt, _id: { $gt: anchor._id } },
          ],
        })
        .sort({ createdAt: 1, _id: 1 })
        .limit(8)
        .exec(),
    ]);
    return this.messageResults(
      id,
      userId,
      [...before.reverse(), anchor, ...after],
      null,
    );
  }

  async messageById(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
  ) {
    await this.conversationScope(workspaceId, id, userId);
    return this.messageResults(
      id,
      userId,
      [await this.findMessage(id, messageId)],
      null,
    );
  }

  async pins(workspaceId: string, id: string, userId: string, after?: string) {
    await this.conversationScope(workspaceId, id, userId);
    const cursor = after ? parseTimeCursor(after, /^[a-f0-9]{24}$/i) : null;
    const rows = await this.messages
      .find({
        conversationId: id,
        deletedAt: null,
        pinnedAt: { $type: 'date' },
        ...(cursor
          ? {
              $or: [
                { pinnedAt: { $lt: cursor.at } },
                {
                  pinnedAt: cursor.at,
                  _id: { $lt: new Types.ObjectId(cursor.id) },
                },
              ],
            }
          : {}),
      })
      .sort({ pinnedAt: -1, _id: -1 })
      .limit(resultPageSize + 1)
      .exec();
    const page = rows.slice(0, resultPageSize);
    const last = page.at(-1);
    return this.messageResults(
      id,
      userId,
      page,
      rows.length > resultPageSize && last?.pinnedAt
        ? last.pinnedAt.toISOString() + ':' + last.id
        : null,
      '',
    );
  }

  async setPin(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
    pin: boolean,
  ) {
    await this.conversationScope(workspaceId, id, userId);
    if (!/^[a-f0-9]{24}$/i.test(messageId))
      throw new BadRequestException('Invalid message ID');
    const row =
      (await this.messages
        .findOneAndUpdate(
          {
            conversationId: id,
            _id: messageId,
            deletedAt: null,
            ...(pin ? { pinnedAt: null } : {}),
          },
          pin
            ? { $set: { pinnedAt: new Date(), pinnedById: userId } }
            : { $unset: { pinnedAt: 1, pinnedById: 1 } },
          { returnDocument: 'after', timestamps: false },
        )
        .exec()) ?? (await this.findMessage(id, messageId));
    if (row.deletedAt) throw new NotFoundException('Message was deleted');
    return this.messageWithReactions(row, userId);
  }

  private async touchConversation(workspaceId: string, id: string, at: Date) {
    try {
      await this.prisma.chatConversation.updateMany({
        where: { workspaceId, id, updatedAt: { lt: at } },
        data: { updatedAt: at },
      });
    } catch {
      this.logger.warn('Could not refresh chat conversation activity');
    }
  }

  async send(
    workspaceId: string,
    id: string,
    userId: string,
    dto: SendChatMessageDto | UploadChatMessageDto,
    files: Express.Multer.File[] = [],
  ) {
    const chat = await this.conversationScope(workspaceId, id, userId);
    const key = {
      conversationId: id,
      senderId: userId,
      clientMessageId: dto.clientMessageId,
    };
    const existing = await this.messages.findOne(key).exec();
    if (existing) return this.messageWithReactions(existing, userId);
    const content = dto.content?.trim() ?? '';
    const stagedIds = 'attachmentIds' in dto ? (dto.attachmentIds ?? []) : [];
    if (!content && !files.length && !stagedIds.length)
      throw new BadRequestException('Add a message or attachment');
    this.validateContent(dto.content ?? '');
    const mentions = await this.validateMentions(
      workspaceId,
      id,
      userId,
      chat,
      content,
      'mentions' in dto ? dto.mentions : [],
    );
    if (dto.replyTo) {
      const original = await this.findMessage(id, dto.replyTo);
      if (original.deletedAt)
        throw new BadRequestException('Cannot reply to a deleted message');
    }
    const uploaded = files.length
      ? await this.attachments.upload(id, files)
      : [];
    const attached = stagedIds.length
      ? await this.attachments.forMessage(
          id,
          userId,
          dto.clientMessageId,
          stagedIds,
        )
      : uploaded;
    if (uploaded.length) {
      try {
        await this.conversation(workspaceId, id, userId);
      } catch (error) {
        await this.attachments.clean(uploaded);
        throw error;
      }
    }
    try {
      const row = await this.messages.create({
        ...key,
        content,
        mentions,
        attachments: attached,
        messageType: attached.length ? 'FILE' : 'TEXT',
        replyTo: dto.replyTo,
      });
      await this.touchConversation(workspaceId, id, row.createdAt);
      return this.message(row);
    } catch (error) {
      if (!(
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      ))
        throw error;
      await this.attachments.clean(uploaded);
      return this.messageWithReactions(
        await this.messages.findOne(key).orFail().exec(),
        userId,
      );
    }
  }

  async attachment(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
    attachmentId: string,
  ) {
    await this.conversation(workspaceId, id, userId);
    const message = await this.findMessage(id, messageId);
    const file = message.attachments?.find(
      (attachment) => attachment.id === attachmentId && attachment.key,
    );
    if (message.deletedAt || !file || !file.key || !file.id) {
      throw new NotFoundException('Attachment not found');
    }
    const attachment: ChatAttachment = {
      id: file.id,
      key: file.key,
      fileName: file.fileName,
      mimeType: file.mimeType,
      size: file.size,
      preview: file.preview,
    };
    return attachment;
  }

  async thumbnail(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
    attachmentId: string,
  ) {
    const file = await this.attachment(
      workspaceId,
      id,
      userId,
      messageId,
      attachmentId,
    );
    if (file.preview !== undefined) return { preview: file.preview || null };
    const preview = await this.attachments.legacyThumbnail(file);
    await this.messages
      .updateOne(
        {
          _id: messageId,
          conversationId: id,
          deletedAt: null,
          attachments: {
            $elemMatch: { id: attachmentId, preview: { $exists: false } },
          },
        },
        { $set: { 'attachments.$.preview': preview ?? '' } },
        { timestamps: false },
      )
      .exec();
    return { preview: preview ?? null };
  }

  async download(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
    attachmentId: string,
  ) {
    const file = await this.attachment(
      workspaceId,
      id,
      userId,
      messageId,
      attachmentId,
    );
    return { file, ...(await this.attachments.download(file)) };
  }

  async edit(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
    content?: string,
    mentions?: ChatMention[],
  ) {
    if (content !== undefined) this.validateContent(content);
    const chat = await this.conversationScope(workspaceId, id, userId);
    const row = await this.findMessage(id, messageId);
    if (row.senderId !== userId)
      throw new ForbiddenException('Only the sender can change this message');
    const nextContent = content?.trim() ?? '';
    const nextMentions =
      content === undefined
        ? []
        : mentions === undefined && nextContent === row.content
          ? (row.mentions ?? [])
          : await this.validateMentions(
              workspaceId,
              id,
              userId,
              chat,
              nextContent,
              mentions,
              row,
            );
    const changed = await this.messages
      .findOneAndUpdate(
        { _id: row._id, deletedAt: null },
        content === undefined
          ? {
              $set: { content: '', mentions: [], deletedAt: new Date() },
              $unset: { pinnedAt: 1, pinnedById: 1 },
            }
          : {
              content: nextContent,
              mentions: nextMentions,
              editedAt: new Date(),
            },
        { returnDocument: 'after' },
      )
      .exec();
    if (!changed && content !== undefined)
      throw new NotFoundException('Message was deleted');
    return this.messageWithReactions(
      changed ?? (await this.findMessage(id, messageId)),
      userId,
    );
  }

  async read(
    workspaceId: string,
    id: string,
    userId: string,
    messageId: string,
  ) {
    const chat = await this.conversation(workspaceId, id, userId);
    const row = await this.findMessage(id, messageId);
    if (
      !chat.members.some((member) => member.userId === userId) &&
      (chat.kind === 'PUBLIC' || chat.kind === 'PROJECT')
    ) {
      await this.prisma.chatMember.createMany({
        data: [{ conversationId: id, userId }],
        skipDuplicates: true,
      });
    }
    const key =
      row.createdAt.toISOString() +
      ':' +
      (row._id as Types.ObjectId).toHexString();
    const updated = await this.prisma.chatMember.updateMany({
      where: {
        conversationId: id,
        userId,
        OR: [{ lastReadKey: null }, { lastReadKey: { lt: key } }],
      },
      data: { lastReadKey: key },
    });
    return { messageId, advanced: updated.count > 0 };
  }
}
