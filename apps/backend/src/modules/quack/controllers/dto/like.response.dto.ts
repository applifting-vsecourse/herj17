import { LikeSummary } from '@/modules/quack/domain/like';
import { ApiProperty } from '@nestjs/swagger';

export class LikeResponseDto {
  @ApiProperty({ description: 'How many people like the quack' })
  likes!: number;

  @ApiProperty({ description: 'Whether the signed-in user likes it' })
  likedByMe!: boolean;

  static fromDomain({ likes, likedByMe }: LikeSummary): LikeResponseDto {
    return { likes, likedByMe };
  }
}
