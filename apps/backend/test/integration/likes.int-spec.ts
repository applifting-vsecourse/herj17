// Likes over HTTP against the real backend and Postgres: cases 4-14 of cases.md.
import {
  resetDatabase,
  signedOut,
  signUp,
  testDatabase,
  TestUser,
} from './app';

type FeedItem = {
  id: string;
  deleted: boolean;
  likes?: number;
  likedByMe?: boolean;
  replies: FeedItem[];
};

const postQuack = async (
  author: TestUser,
  text = 'a quack',
): Promise<string> => {
  const response = await author.agent
    .post('/api/quacks')
    .send({ text })
    .expect(201);
  return (response.body as { id: string }).id;
};

const like = (user: TestUser, quackId: string) =>
  user.agent.put(`/api/quacks/${quackId}/like`);

const unlike = (user: TestUser, quackId: string) =>
  user.agent.delete(`/api/quacks/${quackId}/like`);

const feedItem = async (
  viewer: TestUser,
  quackId: string,
): Promise<FeedItem | undefined> => {
  const response = await viewer.agent.get('/api/quacks').expect(200);
  return (response.body as FeedItem[]).find(({ id }) => id === quackId);
};

describe('Likes (integration)', () => {
  let ann: TestUser;
  let bob: TestUser;

  beforeEach(async () => {
    await resetDatabase();
    [ann, bob] = [await signUp('Ann'), await signUp('Bob')];
  });

  afterAll(async () => {
    await testDatabase.$disconnect();
  });

  it('answers 401 to a signed-out visitor and records nothing', async () => {
    const quackId = await postQuack(ann);

    await signedOut().put(`/api/quacks/${quackId}/like`).expect(401);
    await signedOut().delete(`/api/quacks/${quackId}/like`).expect(401);

    expect(await feedItem(ann, quackId)).toMatchObject({ likes: 0 });
  });

  it('records a like and shows it in the feed', async () => {
    const quackId = await postQuack(ann);

    const response = await like(bob, quackId).expect(200);

    expect(response.body).toEqual({ likes: 1, likedByMe: true });
    expect(await feedItem(bob, quackId)).toMatchObject({
      likes: 1,
      likedByMe: true,
    });
  });

  it('counts a second like by the same person once', async () => {
    const quackId = await postQuack(ann);
    await like(bob, quackId).expect(200);

    const response = await like(bob, quackId).expect(200);

    expect(response.body).toEqual({ likes: 1, likedByMe: true });
  });

  it("adds up two people's likes, the author's own included", async () => {
    const quackId = await postQuack(ann);
    await like(bob, quackId).expect(200);

    const response = await like(ann, quackId).expect(200);

    expect(response.body).toEqual({ likes: 2, likedByMe: true });
    expect(await feedItem(bob, quackId)).toMatchObject({
      likes: 2,
      likedByMe: true,
    });
  });

  it('shows others the count but not as their own like', async () => {
    const quackId = await postQuack(ann);
    await like(bob, quackId).expect(200);

    expect(await feedItem(ann, quackId)).toMatchObject({
      likes: 1,
      likedByMe: false,
    });
  });

  it('takes a like back', async () => {
    const quackId = await postQuack(ann);
    await like(bob, quackId).expect(200);

    const response = await unlike(bob, quackId).expect(200);

    expect(response.body).toEqual({ likes: 0, likedByMe: false });
    expect(await feedItem(bob, quackId)).toMatchObject({
      likes: 0,
      likedByMe: false,
    });
  });

  it('unliking without a like changes nothing', async () => {
    const quackId = await postQuack(ann);

    const response = await unlike(bob, quackId).expect(200);

    expect(response.body).toEqual({ likes: 0, likedByMe: false });
  });

  it('starts a new quack at zero likes', async () => {
    const response = await ann.agent
      .post('/api/quacks')
      .send({ text: 'brand new' })
      .expect(201);

    expect(response.body).toMatchObject({ likes: 0, likedByMe: false });
    expect(
      await feedItem(ann, (response.body as { id: string }).id),
    ).toMatchObject({ likes: 0, likedByMe: false });
  });

  it('likes a reply without touching its parent', async () => {
    const quackId = await postQuack(ann);
    const reply = await bob.agent
      .post(`/api/quacks/${quackId}/replies`)
      .send({ text: 'a reply' })
      .expect(201);
    const replyId = (reply.body as { id: string }).id;

    const response = await like(ann, replyId).expect(200);

    expect(response.body).toEqual({ likes: 1, likedByMe: true });
    const parent = await feedItem(ann, quackId);
    expect(parent).toMatchObject({ likes: 0 });
    expect(parent?.replies).toEqual([
      expect.objectContaining({ id: replyId, likes: 1, likedByMe: true }),
    ]);
  });

  it("answers 404 for a quack that doesn't exist", async () => {
    await like(bob, 'no-such-quack').expect(404);
    await unlike(bob, 'no-such-quack').expect(404);
  });

  it("removes a deleted quack's likes and refuses new ones", async () => {
    const quackId = await postQuack(ann);
    await bob.agent
      .post(`/api/quacks/${quackId}/replies`)
      .send({ text: 'keeps the tombstone in the feed' })
      .expect(201);
    await like(bob, quackId).expect(200);
    await ann.agent.delete(`/api/quacks/${quackId}`).expect(204);

    await like(bob, quackId).expect(404);
    await unlike(bob, quackId).expect(404);

    const tombstone = await feedItem(bob, quackId);
    expect(tombstone).toMatchObject({ deleted: true });
    expect(tombstone?.likes).toBeUndefined();
    const [{ count }] = await testDatabase.$queryRaw<{ count: bigint }[]>`
      SELECT count(*) FROM "quack_like" WHERE "quackId" = ${quackId}`;
    expect(Number(count)).toBe(0);
  });
});
