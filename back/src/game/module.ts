import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../repo/user.js';
import { PlayerStats } from '../repo/player-stats.js';
import { Match } from '../repo/match.js';
import { MatchController } from './controller.js';
import { GameGateway } from './gateway.js';
import { GameService } from './service.js';
import { SessionsService } from './sessions.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, PlayerStats, Match])],
  controllers: [MatchController],
  providers: [GameService, SessionsService, GameGateway],
  exports: [GameService, SessionsService],
})
export class GameModule {}
