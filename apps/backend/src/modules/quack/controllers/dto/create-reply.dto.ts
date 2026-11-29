import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { QUACK_MOODS, QuackMoodDto } from './create-quack.dto';

// A reply is validated like a quack, but can't carry a poll: with the
// controller's forbidNonWhitelisted pipe, sending one is a 400.
export class CreateReplyDto {
  @ApiProperty({
    description: 'Body of the reply',
    example: 'Couldn’t agree more!',
    maxLength: 280,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(280)
  text!: string;

  @ApiPropertyOptional({ enum: QUACK_MOODS })
  @IsOptional()
  @IsEnum(QUACK_MOODS)
  mood?: QuackMoodDto;
}
