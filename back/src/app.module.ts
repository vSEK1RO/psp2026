import { Module } from '@nestjs/common';
import { AuthModule } from './auth/module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './repo/user.js';
import { Identity } from './repo/identity.js';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'postgres',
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
