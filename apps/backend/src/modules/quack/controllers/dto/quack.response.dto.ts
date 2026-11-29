import { Quack, QuackMood } from '@/modules/quack/domain/quack';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PollResponseDto } from './poll.response.dto';

class QuackUserDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  username!: string;
}

export class QuackResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({
    description:
      'A deleted quack that still has replies (a tombstone): no text, author, mood or poll',
  })
  deleted!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'null when deleted',
  })
  text!: string | null;

  @ApiPropertyOptional({ enum: ['happy', 'sad', 'angry', 'silly'] })
  mood?: QuackMood;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'null when deleted',
  })
  userId!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({
    type: QuackUserDto,
    nullable: true,
    description: 'null when deleted',
  })
  user!: QuackUserDto | null;

  @ApiPropertyOptional({ type: PollResponseDto })
  poll?: PollResponseDto;

  @ApiPropertyOptional({
    description: 'How many people like it; absent on a tombstone',
  })
  likes?: number;

  @ApiPropertyOptional({
    description: 'Whether the signed-in user likes it; absent on a tombstone',
  })
  likedByMe?: boolean;

  @ApiProperty({
    type: () => [QuackResponseDto],
    description: 'Replies, oldest first; always empty on a reply',
  })
  replies!: QuackResponseDto[];

  static fromDomain(quack: Quack): QuackResponseDto {
    const replies = (quack.replies ?? []).map(QuackResponseDto.fromDomain);
    // A tombstone is built from scratch, never from the quack's fields, so
    // nothing it said or who said it can leak (docs/adr/0001).
    if (quack.deletedAt) {
      return {
        id: quack.id,
        deleted: true,
        text: null,
        user: null,
        userId: null,
        createdAt: quack.createdAt,
        replies,
      };
    }
    if (!quack.user) {
      throw new Error(
        `QuackResponseDto.fromDomain expected quack.user to be loaded for quack ${quack.id}`,
      );
    }
    return {
      id: quack.id,
      deleted: false,
      text: quack.text,
      mood: quack.mood,
      userId: quack.userId,
      createdAt: quack.createdAt,
      user: {
        id: quack.user.id,
        name: quack.user.name,
        username: quack.user.username,
      },
      poll: quack.poll ? PollResponseDto.fromDomain(quack.poll) : undefined,
      likes: quack.likes,
      likedByMe: quack.likedByMe,
      replies,
    };
  }
}
