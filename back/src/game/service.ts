import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { User } from '../repo/user.js';
import { PlayerStats } from '../repo/player-stats.js';
import { Match } from '../repo/match.js';
import type { Gamemode } from './types.js';

export interface PublicStats {
  elo: number;
  wins: number;
  losses: number;
  draws: number;
}

@Injectable()
export class GameService {
  constructor(
    @InjectRepository(PlayerStats)
    private readonly statsRepo: Repository<PlayerStats>,
    @InjectRepository(Match)
    private readonly matchRepo: Repository<Match>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  async getStats(userId: number, gamemode: Gamemode): Promise<PublicStats> {
    const stats = await this.statsRepo.findOneBy({ userId, gamemode });
    return stats
      ? { elo: stats.elo, wins: stats.wins, losses: stats.losses, draws: stats.draws }
      : { elo: 1000, wins: 0, losses: 0, draws: 0 };
  }

  async getVisibleElo(user: User, gamemode: Gamemode) {
    if (user.hiddenBy !== null) return null;
    return (await this.getStats(user.id, gamemode)).elo;
  }

  async getLeaderboard(params: {
    gamemode: Gamemode;
    name?: string;
    eloMax?: number;
    page: number;
    pageSize: number;
  }) {
    const users = await this.userRepo.find({
      where: { hiddenBy: IsNull() },
      order: { id: 'ASC' },
    });
    const stats = await this.statsRepo.findBy({ gamemode: params.gamemode });
    const statsByUser = new Map(stats.map(s => [s.userId, s]));
    const name = params.name?.trim().toLowerCase();

    const rows = users
      .map(user => {
        const s = statsByUser.get(user.id);
        return {
          id: user.id,
          name: user.name,
          picture: user.picture,
          elo: s?.elo ?? 1000,
          wins: s?.wins ?? 0,
          losses: s?.losses ?? 0,
          draws: s?.draws ?? 0,
          hidden: false,
        };
      })
      .filter(row => !name || row.name.toLowerCase().includes(name))
      .filter(row => params.eloMax === undefined || params.eloMax === null || row.elo <= params.eloMax)
      .sort((a, b) => b.elo - a.elo || a.id - b.id);

    const total = rows.length;
    const offset = (params.page - 1) * params.pageSize;

    return {
      users: rows.slice(offset, offset + params.pageSize),
      total,
    };
  }

  async getMatchHistory(params: {
    userId: number;
    gamemode: Gamemode;
    page: number;
    pageSize: number;
  }) {
    const [matches, total] = await this.matchRepo.findAndCount({
      where: [
        { player1Id: params.userId, gamemode: params.gamemode },
        { player2Id: params.userId, gamemode: params.gamemode },
      ],
      order: { playedAt: 'DESC', id: 'DESC' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    });

    const opponentIds = [...new Set(matches.map(m => (m.player1Id === params.userId ? m.player2Id : m.player1Id)))];
    const opponents = opponentIds.length
      ? await this.userRepo.find({ where: { id: In(opponentIds) } })
      : [];
    const opponentById = new Map(opponents.map(u => [u.id, u]));

    return {
      total,
      matches: matches.map(m => {
        const opponentId = m.player1Id === params.userId ? m.player2Id : m.player1Id;
        const opponent = opponentById.get(opponentId);
        const result = m.winnerId === null ? 'draw' : m.winnerId === params.userId ? 'win' : 'loss';
        return {
          id: m.id,
          gamemode: m.gamemode,
          opponentId,
          opponentName: opponent?.name ?? 'Unknown',
          opponentPicture: opponent?.picture ?? '',
          result,
          playedAt: m.playedAt,
        };
      }),
    };
  }

  async recordMatch(hostId: number, guestId: number, gamemode: Gamemode, winnerId: number | null) {
    return this.dataSource.transaction(async manager => {
      const getOrCreate = async (userId: number) => {
        let stats = await manager.findOneBy(PlayerStats, { userId, gamemode });
        if (!stats) {
          stats = manager.create(PlayerStats, {
            userId,
            gamemode,
            elo: 1000,
            wins: 0,
            losses: 0,
            draws: 0,
          });
          await manager.save(stats);
        }
        return stats;
      };

      const host = await getOrCreate(hostId);
      const guest = await getOrCreate(guestId);

      const expectedHost = 1 / (1 + 10 ** ((guest.elo - host.elo) / 400));
      const expectedGuest = 1 - expectedHost;
      const k = 32;
      const hostScore = winnerId === null ? 0.5 : winnerId === hostId ? 1 : 0;
      const guestScore = 1 - hostScore;

      host.elo = Math.round(host.elo + k * (hostScore - expectedHost));
      guest.elo = Math.round(guest.elo + k * (guestScore - expectedGuest));

      if (winnerId === null) {
        host.draws++;
        guest.draws++;
      } else if (winnerId === hostId) {
        host.wins++;
        guest.losses++;
      } else {
        guest.wins++;
        host.losses++;
      }

      await manager.save([host, guest]);

      const match = manager.create(Match, {
        gamemode,
        player1Id: hostId,
        player2Id: guestId,
        winnerId,
      });
      await manager.save(match);

      return {
        matchId: match.id,
        host: { elo: host.elo, wins: host.wins, losses: host.losses, draws: host.draws },
        guest: { elo: guest.elo, wins: guest.wins, losses: guest.losses, draws: guest.draws },
      };
    });
  }
}
