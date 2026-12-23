import { Module } from '@nestjs/common'
import { UserController } from './controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../repo/user.js';
import { GameModule } from '../game/module.js';

@Module({
  controllers: [UserController],
  imports: [TypeOrmModule.forFeature([User]), GameModule]
})
export class UserModule { }
