import { Module } from '@nestjs/common';
import { AuthModule } from './auth/module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthenticationModule } from '@nestjs/authentication'
import { User } from './repo/user.js';
import { Identity } from './repo/identity.js';
import { PlayerStats } from './repo/player-stats.js';
import { Match } from './repo/match.js';
import { UserModule } from './user/module.js';
import { GameModule } from './game/module.js';

const isProd = process.env.NODE_ENV === 'production' 

@Module({
  imports: [
    AuthModule,
    UserModule,
    GameModule,
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'postgres',
      port: 5432,
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      entities: [User, Identity, PlayerStats, Match],
      synchronize: !isProd,
    }),
    AuthenticationModule.forRoot({
      accessToken: {
        key: process.env.JWT_SECRET!,
        ttl: isProd ? '15m' : '15s',
      },
      refreshToken: {
        ttl: isProd ? '30d' : '45s',
      }
    }),
  ],
})
export class AppModule { }
