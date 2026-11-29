import {
  PollNotFoundError,
  PollOptionNotFoundError,
} from '@/modules/quack/domain/poll';
import {
  CannotReplyToReplyError,
  QuackNotFoundError,
  QuackNotOwnedError,
} from '@/modules/quack/domain/quack';
import { QuacksService } from '@/modules/quack/services/quacks.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateQuackDto } from './dto/create-quack.dto';
import { CreateReplyDto } from './dto/create-reply.dto';
import { LikeResponseDto } from './dto/like.response.dto';
import { PollResponseDto } from './dto/poll.response.dto';
import { QuackResponseDto } from './dto/quack.response.dto';
import { VoteDto } from './dto/vote.dto';

@ApiTags('quacks')
@Controller('quacks')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class QuacksController {
  constructor(private readonly quacksService: QuacksService) {}

  @Get()
  @ApiOperation({ summary: 'List all quacks' })
  @ApiResponse({ status: 200, type: [QuackResponseDto] })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async list(@User() user: Identity): Promise<QuackResponseDto[]> {
    const quacks = await this.quacksService.getQuacks(user);
    return quacks.map(QuackResponseDto.fromDomain);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a quack' })
  @ApiResponse({ status: 201, type: QuackResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async create(
    @User() user: Identity,
    @Body() body: CreateQuackDto,
  ): Promise<QuackResponseDto> {
    const quack = await this.quacksService.createQuack(user, {
      text: body.text,
      mood: body.mood,
      pollOptions: body.poll?.options,
    });
    return QuackResponseDto.fromDomain(quack);
  }

  @Post(':quackId/replies')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Reply to a quack (replies go one level deep)' })
  @ApiResponse({ status: 201, type: QuackResponseDto })
  @ApiResponse({ status: 400, description: 'The quack is itself a reply' })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Quack does not exist or was deleted',
  })
  async reply(
    @User() user: Identity,
    @Param('quackId') quackId: string,
    @Body() body: CreateReplyDto,
  ): Promise<QuackResponseDto> {
    try {
      const reply = await this.quacksService.replyToQuack(user, quackId, {
        text: body.text,
        mood: body.mood,
      });
      return QuackResponseDto.fromDomain(reply);
    } catch (error) {
      if (error instanceof QuackNotFoundError) {
        throw new NotFoundException('This quack no longer exists');
      }
      if (error instanceof CannotReplyToReplyError) {
        throw new BadRequestException(
          'You can only reply to a quack, not to a reply',
        );
      }
      throw error;
    }
  }

  @Delete(':quackId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Delete a quack or reply: your own, or any as an admin. Leaves a tombstone while it has replies',
  })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 403,
    description: 'Quack belongs to someone else and you are not an admin',
  })
  @ApiResponse({ status: 404, description: 'Quack does not exist' })
  async delete(
    @User() user: Identity,
    @Param('quackId') quackId: string,
  ): Promise<void> {
    try {
      await this.quacksService.deleteQuack(user, quackId);
    } catch (error) {
      if (error instanceof QuackNotFoundError) {
        throw new NotFoundException('This quack no longer exists');
      }
      if (error instanceof QuackNotOwnedError) {
        throw new ForbiddenException('You can only delete your own quacks');
      }
      throw error;
    }
  }

  @Put(':quackId/like')
  @ApiOperation({ summary: 'Like a quack or reply (liking twice counts once)' })
  @ApiResponse({ status: 200, type: LikeResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Quack does not exist or was deleted',
  })
  async like(
    @User() user: Identity,
    @Param('quackId') quackId: string,
  ): Promise<LikeResponseDto> {
    try {
      const summary = await this.quacksService.likeQuack(user, quackId);
      return LikeResponseDto.fromDomain(summary);
    } catch (error) {
      if (error instanceof QuackNotFoundError) {
        throw new NotFoundException('This quack no longer exists');
      }
      throw error;
    }
  }

  @Delete(':quackId/like')
  @ApiOperation({
    summary: 'Take back your like (does nothing if you had not liked it)',
  })
  @ApiResponse({ status: 200, type: LikeResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Quack does not exist or was deleted',
  })
  async unlike(
    @User() user: Identity,
    @Param('quackId') quackId: string,
  ): Promise<LikeResponseDto> {
    try {
      const summary = await this.quacksService.unlikeQuack(user, quackId);
      return LikeResponseDto.fromDomain(summary);
    } catch (error) {
      if (error instanceof QuackNotFoundError) {
        throw new NotFoundException('This quack no longer exists');
      }
      throw error;
    }
  }

  @Put(':quackId/poll/vote')
  @ApiOperation({
    summary: 'Vote in a poll, or move an existing vote to another option',
  })
  @ApiResponse({ status: 200, type: PollResponseDto })
  @ApiResponse({ status: 400, description: 'Option is not part of this poll' })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 404, description: 'Quack has no poll' })
  async vote(
    @User() user: Identity,
    @Param('quackId') quackId: string,
    @Body() body: VoteDto,
  ): Promise<PollResponseDto> {
    try {
      const poll = await this.quacksService.vote(user, quackId, body.optionId);
      return PollResponseDto.fromDomain(poll);
    } catch (error) {
      if (error instanceof PollNotFoundError) {
        throw new NotFoundException('This quack has no poll');
      }
      if (error instanceof PollOptionNotFoundError) {
        throw new BadRequestException('That answer is not part of this poll');
      }
      throw error;
    }
  }
}
