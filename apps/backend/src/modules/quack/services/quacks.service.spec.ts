// Example unit test — the pattern to copy for your own services.
// The repository is mocked, so the test exercises the service in isolation.
import {
  Poll,
  PollNotFoundError,
  PollOptionNotFoundError,
} from '@/modules/quack/domain/poll';
import {
  CannotReplyToReplyError,
  Quack,
  QuackNotFoundError,
  QuackNotOwnedError,
} from '@/modules/quack/domain/quack';
import { QuackRepository } from '@/modules/quack/repositories/quack.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { mock } from 'jest-mock-extended';
import { QuacksService } from './quacks.service';

const aQuack = (overrides: Partial<Quack> = {}): Quack => ({
  id: 'q1',
  text: 'quack quack',
  userId: 'u1',
  createdAt: new Date('2026-01-01T12:00:00Z'),
  updatedAt: new Date('2026-01-01T12:00:00Z'),
  user: { id: 'u1', name: 'Caffeinated Duck', username: 'CaffeinatedDuck' },
  likes: 0,
  likedByMe: false,
  ...overrides,
});

const aPoll = (overrides: Partial<Poll> = {}): Poll => ({
  id: 'p1',
  options: [
    { id: 'o1', text: 'Pizza', votes: 1 },
    { id: 'o2', text: 'Sushi', votes: 0 },
  ],
  totalVotes: 1,
  myVoteOptionId: 'o1',
  ...overrides,
});

const user = { id: 'u1' } as Identity;

describe('QuacksService', () => {
  it('returns quacks from the repository as seen by the viewer', async () => {
    const quacks = [aQuack()];
    const repository = mock<QuackRepository>();
    repository.getQuacks.mockResolvedValue(quacks);

    const service = new QuacksService(repository);

    await expect(service.getQuacks(user)).resolves.toEqual(quacks);
    expect(repository.getQuacks).toHaveBeenCalledWith('u1');
  });

  it('creates a quack owned by the signed-in user', async () => {
    const created = aQuack({ id: 'q2', text: 'hello' });
    const repository = mock<QuackRepository>();
    repository.createQuack.mockResolvedValue(created);

    const service = new QuacksService(repository);

    await expect(service.createQuack(user, { text: 'hello' })).resolves.toEqual(
      created,
    );
    // the author comes from the session, not from the caller's payload
    expect(repository.createQuack).toHaveBeenCalledWith({
      text: 'hello',
      userId: 'u1',
    });
  });

  it('creates a quack with a poll', async () => {
    const repository = mock<QuackRepository>();
    repository.createQuack.mockResolvedValue(aQuack({ poll: aPoll() }));

    const service = new QuacksService(repository);

    await service.createQuack(user, {
      text: 'Lunch?',
      pollOptions: ['Pizza', 'Sushi'],
    });
    expect(repository.createQuack).toHaveBeenCalledWith({
      text: 'Lunch?',
      pollOptions: ['Pizza', 'Sushi'],
      userId: 'u1',
    });
  });

  describe('deleteQuack', () => {
    it("deletes the signed-in user's own quack", async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue('u1');
      repository.deleteQuack.mockResolvedValue(true);

      const service = new QuacksService(repository);

      await expect(service.deleteQuack(user, 'q1')).resolves.toBeUndefined();
      // the delete is scoped to the author from the session
      expect(repository.deleteQuack).toHaveBeenCalledWith({
        id: 'q1',
        userId: 'u1',
      });
    });

    it("refuses to delete someone else's quack", async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue('someone-else');

      const service = new QuacksService(repository);

      await expect(service.deleteQuack(user, 'q1')).rejects.toBeInstanceOf(
        QuackNotOwnedError,
      );
      expect(repository.deleteQuack).not.toHaveBeenCalled();
    });

    it("lets an admin delete someone else's quack", async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue('someone-else');
      repository.deleteQuack.mockResolvedValue(true);

      const service = new QuacksService(repository);
      const admin = { id: 'admin1', role: 'admin' } as Identity;

      await expect(service.deleteQuack(admin, 'q1')).resolves.toBeUndefined();
      // scoped to the author that was checked, not to the admin
      expect(repository.deleteQuack).toHaveBeenCalledWith({
        id: 'q1',
        userId: 'someone-else',
      });
    });

    it("still refuses a regular user someone else's quack", async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue('someone-else');

      const service = new QuacksService(repository);
      const regular = { id: 'u1', role: 'user' } as Identity;

      await expect(service.deleteQuack(regular, 'q1')).rejects.toBeInstanceOf(
        QuackNotOwnedError,
      );
      expect(repository.deleteQuack).not.toHaveBeenCalled();
    });

    it('reports a missing quack to an admin too', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue(null);

      const service = new QuacksService(repository);
      const admin = { id: 'admin1', role: 'admin' } as Identity;

      await expect(service.deleteQuack(admin, 'q1')).rejects.toBeInstanceOf(
        QuackNotFoundError,
      );
    });

    it("reports a quack that doesn't exist", async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.deleteQuack(user, 'q1')).rejects.toBeInstanceOf(
        QuackNotFoundError,
      );
      expect(repository.deleteQuack).not.toHaveBeenCalled();
    });

    it('reports a quack deleted by a concurrent request', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue('u1');
      repository.deleteQuack.mockResolvedValue(false);

      const service = new QuacksService(repository);

      await expect(service.deleteQuack(user, 'q1')).rejects.toBeInstanceOf(
        QuackNotFoundError,
      );
    });
  });

  describe('replyToQuack', () => {
    it('replies to a top-level quack as the signed-in user', async () => {
      const reply = aQuack({ id: 'r1', text: 'hi', parentId: 'q1' });
      const repository = mock<QuackRepository>();
      repository.getReplyTarget.mockResolvedValue({ parentId: null });
      repository.createQuack.mockResolvedValue(reply);

      const service = new QuacksService(repository);

      await expect(
        service.replyToQuack(user, 'q1', { text: 'hi' }),
      ).resolves.toEqual(reply);
      expect(repository.getReplyTarget).toHaveBeenCalledWith('q1');
      // the author comes from the session, the parent from the URL
      expect(repository.createQuack).toHaveBeenCalledWith({
        text: 'hi',
        userId: 'u1',
        parentId: 'q1',
      });
    });

    it('refuses to reply to a reply', async () => {
      const repository = mock<QuackRepository>();
      repository.getReplyTarget.mockResolvedValue({ parentId: 'q0' });

      const service = new QuacksService(repository);

      await expect(
        service.replyToQuack(user, 'r1', { text: 'hi' }),
      ).rejects.toBeInstanceOf(CannotReplyToReplyError);
      expect(repository.createQuack).not.toHaveBeenCalled();
    });

    it('refuses to reply to a missing or deleted quack', async () => {
      const repository = mock<QuackRepository>();
      repository.getReplyTarget.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(
        service.replyToQuack(user, 'q1', { text: 'hi' }),
      ).rejects.toBeInstanceOf(QuackNotFoundError);
      expect(repository.createQuack).not.toHaveBeenCalled();
    });
  });

  describe('likes', () => {
    it('records a like by the signed-in user', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue('someone-else');
      repository.like.mockResolvedValue({ likes: 3, likedByMe: true });

      const service = new QuacksService(repository);

      await expect(service.likeQuack(user, 'q1')).resolves.toEqual({
        likes: 3,
        likedByMe: true,
      });
      // the liker comes from the session
      expect(repository.like).toHaveBeenCalledWith({
        quackId: 'q1',
        userId: 'u1',
      });
    });

    it("removes the signed-in user's like", async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue('someone-else');
      repository.unlike.mockResolvedValue({ likes: 2, likedByMe: false });

      const service = new QuacksService(repository);

      await expect(service.unlikeQuack(user, 'q1')).resolves.toEqual({
        likes: 2,
        likedByMe: false,
      });
      expect(repository.unlike).toHaveBeenCalledWith({
        quackId: 'q1',
        userId: 'u1',
      });
    });

    it('refuses to like a missing or deleted quack', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.likeQuack(user, 'q1')).rejects.toBeInstanceOf(
        QuackNotFoundError,
      );
      expect(repository.like).not.toHaveBeenCalled();
    });

    it('refuses to unlike a missing or deleted quack', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackAuthorId.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.unlikeQuack(user, 'q1')).rejects.toBeInstanceOf(
        QuackNotFoundError,
      );
      expect(repository.unlike).not.toHaveBeenCalled();
    });
  });

  describe('vote', () => {
    it('records the vote of the signed-in user', async () => {
      const repository = mock<QuackRepository>();
      repository.getPollOptionIds.mockResolvedValue({
        pollId: 'p1',
        optionIds: ['o1', 'o2'],
      });
      repository.vote.mockResolvedValue(aPoll({ myVoteOptionId: 'o2' }));

      const service = new QuacksService(repository);

      await expect(service.vote(user, 'q1', 'o2')).resolves.toEqual(
        aPoll({ myVoteOptionId: 'o2' }),
      );
      expect(repository.getPollOptionIds).toHaveBeenCalledWith('q1');
      expect(repository.vote).toHaveBeenCalledWith({
        pollId: 'p1',
        optionId: 'o2',
        userId: 'u1',
      });
    });

    it('refuses to vote on a quack without a poll', async () => {
      const repository = mock<QuackRepository>();
      repository.getPollOptionIds.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.vote(user, 'q1', 'o1')).rejects.toBeInstanceOf(
        PollNotFoundError,
      );
      expect(repository.vote).not.toHaveBeenCalled();
    });

    it("refuses an option that isn't part of the poll", async () => {
      const repository = mock<QuackRepository>();
      repository.getPollOptionIds.mockResolvedValue({
        pollId: 'p1',
        optionIds: ['o1', 'o2'],
      });

      const service = new QuacksService(repository);

      await expect(
        service.vote(user, 'q1', 'other-polls-option'),
      ).rejects.toBeInstanceOf(PollOptionNotFoundError);
      expect(repository.vote).not.toHaveBeenCalled();
    });
  });
});
