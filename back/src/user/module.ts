import { Module } from '@nestjs/common'
import { UserController } from './controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../repo/user.js';

@Module({
  controllers: [UserController],
  imports: [TypeOrmModule.forFeature([User])]
})
export class UserModule { }
