import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ZSerialize, ZParam } from 'nest-zod';
import { UserProfileDTO, UserDTO } from '../dto.js';
import { Repository } from 'typeorm';
import { User } from '../repo/user.js';
import z from 'zod';
import { InjectRepository } from '@nestjs/typeorm';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { RolesGuard } from '../auth/roles.guard.js';
import { parseGamemode } from '../game/engine.js';
import { GameService } from '../game/service.js';

const PAGE_SIZE = 20;

@Controller('user')
@UseGuards(RolesGuard)
export class UserController {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly gameService: GameService,
  ) {}

  @Authenticate({ optional: true })
  @Get()
  async leaderboard(
    @Query('name') name?: string,
    @Query('elo-max') eloMaxRaw?: string,
    @Query('gamemode') gamemodeRaw?: string,
    @Query('pagination') paginationRaw?: string,
  ) {
    const gamemode = parseGamemode(gamemodeRaw);
    const page = Math.max(1, Number(paginationRaw) || 1);
    const eloMax = eloMaxRaw === undefined || eloMaxRaw === '' ? undefined : Number(eloMaxRaw);

    return this.gameService.getLeaderboard({
      gamemode,
      name,
      eloMax: eloMax !== undefined && Number.isFinite(eloMax) ? eloMax : undefined,
      page,
      pageSize: PAGE_SIZE,
    });
  }

  @Authenticate({ optional: true })
  @Get(':id/match')
  async history(
    @ZParam('id', z.coerce.number()) id: number,
    @Query('gamemode') gamemodeRaw?: string,
    @Query('pagination') paginationRaw?: string,
  ) {
    const gamemode = parseGamemode(gamemodeRaw);
    const page = Math.max(1, Number(paginationRaw) || 1);
    return this.gameService.getMatchHistory({
      userId: id,
      gamemode,
      page,
      pageSize: 10,
    });
  }

  @Authenticate({ optional: true })
  @Get(':id')
  @ZSerialize(UserProfileDTO)
  async profile(
    @ZParam('id', z.coerce.number()) id: number,
    @CurrentUser() viewer: User | null,
    @Query('gamemode') gamemodeRaw?: string,
  ): Promise<UserProfileDTO> {
    const user = await this.userRepo.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');

    return this.toProfile(user, viewer, parseGamemode(gamemodeRaw));
  }

  @Put(':id')
  async setHidden(
    @ZParam('id', z.coerce.number()) id: number,
    @CurrentUser() actor: User,
    @Query('hidden') hiddenRaw?: string,
    @Body() body?: { hidden?: number | string | boolean },
    @Query('gamemode') gamemodeRaw?: string,
  ) {
    const user = await this.userRepo.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');

    const isAdmin = actor.role === 'admin';
    if (!isAdmin && actor.id !== user.id) {
      throw new ForbiddenException('You can only change your own profile');
    }

    const raw = hiddenRaw ?? body?.hidden;
    const hidden = raw === 1 || raw === '1' || raw === 'true' || raw === true;

    if (hidden) {
      user.hiddenBy = isAdmin && actor.id !== user.id ? actor.id : user.id;
    } else {
      if (!isAdmin && user.hiddenBy !== null && user.hiddenBy !== user.id) {
        throw new ForbiddenException('Profile was hidden by an administrator');
      }
      user.hiddenBy = null;
    }

    await this.userRepo.save(user);
    return this.toProfile(user, actor, parseGamemode(gamemodeRaw));
  }

  private async toProfile(user: User, viewer: User | null, gamemode: ReturnType<typeof parseGamemode>): Promise<UserProfileDTO> {
    const stats = await this.gameService.getStats(user.id, gamemode);
    const canSeePrivate = viewer !== null && (viewer.id === user.id || viewer.role === 'admin');
    const canSeeElo = user.hiddenBy === null || canSeePrivate;

    const dto: UserDTO = {
      id: user.id,
      email: canSeePrivate ? user.email : null,
      name: user.name,
      picture: user.picture,
      role: user.role,
    };

    return {
      ...dto,
      hiddenBy: user.hiddenBy,
      elo: canSeeElo ? stats.elo : null,
      wins: stats.wins,
      losses: stats.losses,
    };
  }
}
