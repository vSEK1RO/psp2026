import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { parseGamemode } from './engine.js';
import { SessionsService } from './sessions.js';

const PAGE_SIZE = 20;

@Controller('match')
export class MatchController {
  constructor(private readonly sessions: SessionsService) {}

  @Public()
  @Get()
  list(
    @Query('name') name?: string,
    @Query('elo-max') eloMaxRaw?: string,
    @Query('gamemode') gamemodeRaw?: string,
    @Query('pagination') paginationRaw?: string,
  ) {
    const gamemode = parseGamemode(gamemodeRaw);
    const page = Math.max(1, Number(paginationRaw) || 1);
    const eloMax = eloMaxRaw === undefined || eloMaxRaw === '' ? null : Number(eloMaxRaw);
    const search = name?.trim().toLowerCase();

    let sessions = this.sessions.listOpen(gamemode);
    if (search) {
      sessions = sessions.filter(s => s.hostName.toLowerCase().includes(search));
    }
    if (eloMax !== null && Number.isFinite(eloMax)) {
      sessions = sessions.filter(s => s.hostElo !== null && s.hostElo <= eloMax);
    }

    const total = sessions.length;
    const offset = (page - 1) * PAGE_SIZE;
    return {
      sessions: sessions.slice(offset, offset + PAGE_SIZE),
      total,
    };
  }
}
