import { ValidationPipe } from '@nestjs/common';
import { CreateReplyDto } from './create-reply.dto';

// Same options as the controller's pipe, so this is what a request goes through.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const validate = (body: unknown): Promise<unknown> =>
  pipe.transform(body, { type: 'body', metatype: CreateReplyDto });

describe('CreateReplyDto', () => {
  it('accepts text', async () => {
    await expect(validate({ text: 'hi' })).resolves.toEqual({ text: 'hi' });
  });

  it('accepts text with a mood', async () => {
    await expect(validate({ text: 'hi', mood: 'happy' })).resolves.toEqual({
      text: 'hi',
      mood: 'happy',
    });
  });

  it.each([
    ['a poll', { text: 'hi', poll: { options: ['a', 'b'] } }],
    ['empty text', { text: '' }],
    ['too long text', { text: 'x'.repeat(281) }],
    ['an unknown mood', { text: 'hi', mood: 'grumpy' }],
  ])('rejects %s', async (_, body) => {
    await expect(validate(body)).rejects.toThrow();
  });
});
