import { Quack } from '@/modules/quack/domain/quack';
import { QuackResponseDto } from './quack.response.dto';

const author = { id: 'u1', name: 'Caffeinated Duck', username: 'CaffDuck' };

const aQuack = (overrides: Partial<Quack> = {}): Quack => ({
  id: 'q1',
  text: 'quack quack',
  userId: 'u1',
  createdAt: new Date('2026-01-01T12:00:00Z'),
  updatedAt: new Date('2026-01-01T12:00:00Z'),
  user: author,
  likes: 0,
  likedByMe: false,
  ...overrides,
});

describe('QuackResponseDto', () => {
  it('maps a live quack with its replies', () => {
    const reply = aQuack({ id: 'r1', text: 'hi', parentId: 'q1', replies: [] });
    const dto = QuackResponseDto.fromDomain(aQuack({ replies: [reply] }));

    expect(dto).toMatchObject({
      id: 'q1',
      deleted: false,
      text: 'quack quack',
      user: author,
      replies: [{ id: 'r1', deleted: false, text: 'hi', replies: [] }],
    });
  });

  it("sends a quack's likes as the viewer sees them", () => {
    const dto = QuackResponseDto.fromDomain(
      aQuack({ likes: 2, likedByMe: true, replies: [] }),
    );

    expect(dto).toMatchObject({ likes: 2, likedByMe: true });
  });

  it('sends a tombstone without its content or author', () => {
    const reply = aQuack({
      id: 'r1',
      text: 'hi',
      parentId: 'q1',
      userId: 'u2',
      user: { id: 'u2', name: 'Deep Duck', username: 'DeepDuck' },
    });
    const tombstone = aQuack({
      // even if the repository ever handed over content, it must not leave
      text: 'secret words',
      mood: 'angry',
      deletedAt: new Date('2026-01-02T12:00:00Z'),
      replies: [reply],
    });

    const dto = QuackResponseDto.fromDomain(tombstone);

    expect(dto).toEqual({
      id: 'q1',
      deleted: true,
      text: null,
      user: null,
      userId: null,
      createdAt: tombstone.createdAt,
      replies: [expect.objectContaining({ id: 'r1', text: 'hi' })],
    });
    expect(JSON.stringify(dto)).not.toContain('secret words');
    expect(JSON.stringify(dto)).not.toContain('Caffeinated Duck');
  });
});
