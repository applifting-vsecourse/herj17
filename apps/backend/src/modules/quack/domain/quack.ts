import { LikeSummary } from '@/modules/quack/domain/like';
import { Poll } from '@/modules/quack/domain/poll';

export type QuackAuthor = {
  id: string;
  name: string;
  username: string;
};

export type QuackMood = 'happy' | 'sad' | 'angry' | 'silly';

export type Quack = {
  id: string;
  // null on a tombstone: a deleted quack keeps its row, never its content
  text: string | null;
  mood?: QuackMood;
  userId: string;
  // set on a reply: the quack it answers
  parentId?: string;
  createdAt: Date;
  updatedAt: Date;
  // set once deleted; see docs/adr/0001-deleted-quacks-leave-a-tombstone.md
  deletedAt?: Date;
  user?: QuackAuthor;
  poll?: Poll;
  // live replies, oldest first; loaded for top-level quacks in the feed
  replies?: Quack[];
} & LikeSummary;

export class QuackNotFoundError extends Error {
  constructor(quackId: string) {
    super(`Quack ${quackId} does not exist`);
  }
}

export class QuackNotOwnedError extends Error {
  constructor(quackId: string) {
    super(`Quack ${quackId} belongs to someone else`);
  }
}

export class CannotReplyToReplyError extends Error {
  constructor(quackId: string) {
    super(`Quack ${quackId} is a reply; replies go one level deep`);
  }
}
