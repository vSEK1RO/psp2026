import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './repo/user.js';
import { Identity } from './repo/identity.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      entities: [User, Identity],
      synchronize: process.env.NODE_ENV != 'production',
    }),
  ],
})
export class AppModule {}
