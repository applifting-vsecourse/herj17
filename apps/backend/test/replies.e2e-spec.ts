// End-to-end test of replies and tombstone deletes. Like the moderation e2e
// test it talks HTTP to the running app (`pnpm dev`) with the seeded accounts.
//
// Run: pnpm backend test:e2e   (E2E_BACKEND_URL overrides the default)

// a module, so its constants don't clash with the other e2e files'
export {};

const BACKEND_URL = process.env.E2E_BACKEND_URL ?? 'http://localhost:4050';
// BetterAuth rejects requests whose Origin isn't a trusted one
const ORIGIN = process.env.E2E_FRONTEND_URL ?? 'http://localhost:3050';

const AUTHOR = { email: 'caffeinatedduck@example.com', password: 'password1' };
const REPLIER = {
  email: 'deepduckthoughts@example.com',
  password: 'password2',
};

type Credentials = { email: string; password: string };

type FeedQuack = {
  id: string;
  deleted: boolean;
  text: string | null;
  user: { id: string } | null;
  userId: string | null;
  mood?: string;
  poll?: unknown;
  replies: FeedQuack[];
};

const signIn = async ({ email, password }: Credentials): Promise<string> => {
  const response = await fetch(`${BACKEND_URL}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify({ email, password }),
  });
  expect(response.status).toBe(200);
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
};

const request = (
  cookie: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> =>
  fetch(`${BACKEND_URL}/api${path}`, {
    method,
    headers: {
      Cookie: cookie,
      Origin: ORIGIN,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

const post = async (
  cookie: string,
  path: string,
  body: unknown,
): Promise<FeedQuack> => {
  const response = await request(cookie, 'POST', path, body);
  expect(response.status).toBe(201);
  return (await response.json()) as FeedQuack;
};

const feed = async (cookie: string): Promise<FeedQuack[]> => {
  const response = await request(cookie, 'GET', '/quacks');
  expect(response.status).toBe(200);
  return (await response.json()) as FeedQuack[];
};

describe('Replies (e2e)', () => {
  let author: string;
  let replier: string;

  beforeAll(async () => {
    [author, replier] = await Promise.all([signIn(AUTHOR), signIn(REPLIER)]);
  });

  it('nests a reply under its quack, never in the feed on its own', async () => {
    const quack = await post(author, '/quacks', {
      text: `e2e: parent ${Date.now()}`,
    });
    const reply = await post(replier, `/quacks/${quack.id}/replies`, {
      text: 'e2e: a reply',
      mood: 'happy',
    });

    const items = await feed(author);
    expect(items.map(({ id }) => id)).not.toContain(reply.id);
    const parent = items.find(({ id }) => id === quack.id);
    expect(parent?.replies).toEqual([
      expect.objectContaining({ id: reply.id, text: 'e2e: a reply' }),
    ]);
  });

  it('refuses a reply to a reply, a poll on a reply, and a missing quack', async () => {
    const quack = await post(author, '/quacks', {
      text: `e2e: parent ${Date.now()}`,
    });
    const reply = await post(replier, `/quacks/${quack.id}/replies`, {
      text: 'e2e: a reply',
    });

    const toReply = await request(
      author,
      'POST',
      `/quacks/${reply.id}/replies`,
      {
        text: 'e2e: too deep',
      },
    );
    expect(toReply.status).toBe(400);

    const withPoll = await request(
      author,
      'POST',
      `/quacks/${quack.id}/replies`,
      {
        text: 'e2e: poll?',
        poll: { options: ['a', 'b'] },
      },
    );
    expect(withPoll.status).toBe(400);

    const toMissing = await request(author, 'POST', '/quacks/nope/replies', {
      text: 'e2e: hello?',
    });
    expect(toMissing.status).toBe(404);
  });

  it('leaves a tombstone with the replies when a quack is deleted', async () => {
    const text = `e2e: soon gone ${Date.now()}`;
    const quack = await post(author, '/quacks', { text, mood: 'angry' });
    const reply = await post(replier, `/quacks/${quack.id}/replies`, {
      text: 'e2e: still here',
    });

    expect(
      (await request(author, 'DELETE', `/quacks/${quack.id}`)).status,
    ).toBe(204);

    const items = await feed(replier);
    const tombstone = items.find(({ id }) => id === quack.id);
    expect(tombstone).toMatchObject({
      deleted: true,
      text: null,
      user: null,
      userId: null,
    });
    expect(tombstone?.mood).toBeUndefined();
    expect(tombstone?.replies.map(({ id }) => id)).toEqual([reply.id]);
    expect(JSON.stringify(items)).not.toContain(text);

    // a tombstone can't be replied to or deleted again
    const replyToTombstone = await request(
      replier,
      'POST',
      `/quacks/${quack.id}/replies`,
      { text: 'e2e: hello?' },
    );
    expect(replyToTombstone.status).toBe(404);
    expect(
      (await request(author, 'DELETE', `/quacks/${quack.id}`)).status,
    ).toBe(404);

    // once its last reply is deleted, the tombstone leaves the feed
    expect(
      (await request(replier, 'DELETE', `/quacks/${reply.id}`)).status,
    ).toBe(204);
    expect((await feed(author)).map(({ id }) => id)).not.toContain(quack.id);
  });

  it('deletes a poll with its votes', async () => {
    const quack = await post(author, '/quacks', {
      text: `e2e: lunch? ${Date.now()}`,
      poll: { options: ['Pizza', 'Sushi'] },
    });
    const poll = quack.poll as { options: { id: string }[] };
    const vote = await request(
      replier,
      'PUT',
      `/quacks/${quack.id}/poll/vote`,
      {
        optionId: poll.options[0].id,
      },
    );
    expect(vote.status).toBe(200);

    expect(
      (await request(author, 'DELETE', `/quacks/${quack.id}`)).status,
    ).toBe(204);
    expect((await feed(author)).map(({ id }) => id)).not.toContain(quack.id);

    const voteAfter = await request(
      replier,
      'PUT',
      `/quacks/${quack.id}/poll/vote`,
      { optionId: poll.options[1].id },
    );
    expect(voteAfter.status).toBe(404);
  });
});
