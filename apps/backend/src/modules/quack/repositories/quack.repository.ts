import { PrismaService } from '@/core/prisma/prisma.service';
import {
  Prisma,
  Quack as PrismaQuack,
  User as PrismaUser,
} from '@/generated/prisma/client';
import { LikeSummary } from '@/modules/quack/domain/like';
import { Poll } from '@/modules/quack/domain/poll';
import { Quack, QuackMood } from '@/modules/quack/domain/quack';
import { Injectable } from '@nestjs/common';

// Loads a poll with per-option vote counts and the viewer's own vote. Counts
// are COUNT(*) over stored votes, so they can't drift from what is in the DB.
const pollOptionsInclude = {
  options: {
    orderBy: { position: 'asc' },
    include: { _count: { select: { votes: true } } },
  },
} satisfies Prisma.PollInclude;

type ViewerVoteInclude = {
  where: { userId: string };
  select: { optionId: true };
};

const pollInclude = (
  viewerId: string,
): typeof pollOptionsInclude & { votes: ViewerVoteInclude } => ({
  ...pollOptionsInclude,
  votes: { where: { userId: viewerId }, select: { optionId: true } },
});

type PrismaPoll = Prisma.PollGetPayload<{
  include: ReturnType<typeof pollInclude>;
}>;

const mapPrismaPollToDomain = (poll: PrismaPoll): Poll => {
  const options = poll.options.map((option) => ({
    id: option.id,
    text: option.text,
    votes: option._count.votes,
  }));
  return {
    id: poll.id,
    options,
    totalVotes: options.reduce((sum, option) => sum + option.votes, 0),
    myVoteOptionId: poll.votes[0]?.optionId,
  };
};

// Loads the like count (COUNT(*) over like rows, so it can't drift) and the
// viewer's own like, if any. See docs/adr/0002-likes.md
const likesInclude = (viewerId: string) =>
  ({
    _count: { select: { likes: true } },
    likes: { where: { userId: viewerId }, select: { userId: true } },
  }) satisfies Prisma.QuackInclude;

type PrismaLikes = {
  _count?: { likes: number };
  likes?: { userId: string }[];
};

type PrismaQuackWithRelations = PrismaQuack &
  PrismaLikes & {
    user?: PrismaUser;
    poll?: PrismaPoll | null;
    replies?: (PrismaQuack & PrismaLikes & { user?: PrismaUser })[];
  };

const mapPrismaQuackToDomain = (quack: PrismaQuackWithRelations): Quack => ({
  id: quack.id,
  text: quack.text,
  mood: quack.mood ?? undefined,
  userId: quack.userId,
  parentId: quack.parentId ?? undefined,
  createdAt: quack.createdAt,
  updatedAt: quack.updatedAt,
  deletedAt: quack.deletedAt ?? undefined,
  user: quack.user
    ? {
        id: quack.user.id,
        name: quack.user.name,
        username: quack.user.displayUsername ?? quack.user.username ?? '',
      }
    : undefined,
  poll: quack.poll ? mapPrismaPollToDomain(quack.poll) : undefined,
  replies: quack.replies?.map(mapPrismaQuackToDomain),
  likes: quack._count?.likes ?? 0,
  likedByMe: (quack.likes?.length ?? 0) > 0,
});

// Live replies only, oldest first: a deleted reply leaves the thread.
const liveRepliesInclude = (viewerId: string) =>
  ({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
    include: { user: true, ...likesInclude(viewerId) },
  }) satisfies Prisma.Quack$repliesArgs;

/**
 * If you decide to choose a different ORM or database, you should only need to change the repository files methods implementation.
 * Inject what you need instead of PrismaService and re-implement the methods and model mapping.
 */
@Injectable()
export class QuackRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getQuacks(viewerId: string): Promise<Quack[]> {
    const quacks = await this.prisma.quack.findMany({
      // Top-level quacks only; replies come nested under their parent. A
      // tombstone stays in the feed only while it has live replies to hold.
      where: {
        parentId: null,
        OR: [{ deletedAt: null }, { replies: { some: { deletedAt: null } } }],
      },
      include: {
        user: true,
        poll: { include: pollInclude(viewerId) },
        replies: liveRepliesInclude(viewerId),
        ...likesInclude(viewerId),
      },
      orderBy: { createdAt: 'desc' },
    });
    return quacks.map(mapPrismaQuackToDomain);
  }

  async createQuack(createQuackData: {
    text: string;
    mood?: QuackMood;
    pollOptions?: string[];
    userId: string;
    // set to make it a reply
    parentId?: string;
  }): Promise<Quack> {
    const { pollOptions } = createQuackData;
    const quack = await this.prisma.quack.create({
      data: {
        text: createQuackData.text,
        mood: createQuackData.mood,
        user: { connect: { id: createQuackData.userId } },
        parent: createQuackData.parentId
          ? { connect: { id: createQuackData.parentId } }
          : undefined,
        poll: pollOptions
          ? {
              create: {
                options: {
                  create: pollOptions.map((text, position) => ({
                    text,
                    position,
                  })),
                },
              },
            }
          : undefined,
      },
      include: {
        user: true,
        poll: { include: pollInclude(createQuackData.userId) },
        replies: liveRepliesInclude(createQuackData.userId),
        ...likesInclude(createQuackData.userId),
      },
    });
    return mapPrismaQuackToDomain(quack);
  }

  // null for a quack that doesn't exist or is already deleted
  async getQuackAuthorId(quackId: string): Promise<string | null> {
    const quack = await this.prisma.quack.findUnique({
      where: { id: quackId, deletedAt: null },
      select: { userId: true },
    });
    return quack?.userId ?? null;
  }

  // What a reply would hang under; null when missing or deleted.
  async getReplyTarget(
    quackId: string,
  ): Promise<{ parentId: string | null } | null> {
    return this.prisma.quack.findUnique({
      where: { id: quackId, deletedAt: null },
      select: { parentId: true },
    });
  }

  // Deleting leaves a tombstone (docs/adr/0001): the row stays so replies keep
  // their parent, its content goes. The author and "not deleted yet" are part
  // of the WHERE, so only the quack the service checked is touched, and a
  // concurrent second delete matches nothing. Returns false when nothing matched.
  async deleteQuack(quack: { id: string; userId: string }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.quack.updateMany({
        where: { id: quack.id, userId: quack.userId, deletedAt: null },
        data: { text: null, mood: null, deletedAt: new Date() },
      });
      if (count === 0) return false;
      // the poll is content too; its options and votes cascade after it
      await tx.poll.deleteMany({ where: { quackId: quack.id } });
      // and so are its likes (docs/adr/0002-likes.md)
      await tx.like.deleteMany({ where: { quackId: quack.id } });
      return true;
    });
  }

  // Records a like by this user (once, however often it is called) and
  // returns the quack's like summary as this user sees it.
  async like(like: { quackId: string; userId: string }): Promise<LikeSummary> {
    // INSERT … ON CONFLICT DO NOTHING on the (quackId, userId) primary key:
    // concurrent or repeated likes by one person leave exactly one row.
    await this.prisma.like.createMany({ data: [like], skipDuplicates: true });
    return this.getLikeSummary(like);
  }

  // Removes this user's like if there is one, and returns the like summary.
  async unlike(like: {
    quackId: string;
    userId: string;
  }): Promise<LikeSummary> {
    await this.prisma.like.deleteMany({ where: like });
    return this.getLikeSummary(like);
  }

  private async getLikeSummary({
    quackId,
    userId,
  }: {
    quackId: string;
    userId: string;
  }): Promise<LikeSummary> {
    const [likes, mine] = await Promise.all([
      this.prisma.like.count({ where: { quackId } }),
      this.prisma.like.count({ where: { quackId, userId } }),
    ]);
    return { likes, likedByMe: mine > 0 };
  }

  async getPollOptionIds(
    quackId: string,
  ): Promise<{ pollId: string; optionIds: string[] } | null> {
    const poll = await this.prisma.poll.findUnique({
      where: { quackId },
      select: { id: true, options: { select: { id: true } } },
    });
    return poll
      ? { pollId: poll.id, optionIds: poll.options.map(({ id }) => id) }
      : null;
  }

  async vote(vote: {
    pollId: string;
    optionId: string;
    userId: string;
  }): Promise<Poll> {
    // One row per (poll, user) is the primary key, so changing a vote is an
    // upsert and concurrent clicks can never leave two votes behind.
    await this.prisma.pollVote.upsert({
      where: { pollId_userId: { pollId: vote.pollId, userId: vote.userId } },
      create: vote,
      update: { optionId: vote.optionId },
    });
    const poll = await this.prisma.poll.findUniqueOrThrow({
      where: { id: vote.pollId },
      include: pollInclude(vote.userId),
    });
    return mapPrismaPollToDomain(poll);
  }
}
