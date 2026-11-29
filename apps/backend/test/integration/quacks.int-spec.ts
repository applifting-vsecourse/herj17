import { resetDatabase, signedOut, signUp, testDatabase } from './app';

describe('GET /api/quacks (integration)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testDatabase.$disconnect();
  });

  it('answers 401 when signed out', async () => {
    await signedOut().get('/api/quacks').expect(401);
  });

  it('answers 200 with the feed when signed in', async () => {
    const duck = await signUp();
    await duck.agent
      .post('/api/quacks')
      .send({ text: 'hello pond' })
      .expect(201);

    const response = await duck.agent.get('/api/quacks').expect(200);

    expect(response.body).toEqual([
      expect.objectContaining({ text: 'hello pond', userId: duck.id }),
    ]);
  });
});
