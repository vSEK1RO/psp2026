import { Module } from '@nestjs/common';
import { AuthController } from './controller.js';
import { AuthService } from './service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../repo/user.js';
import { Identity } from '../repo/identity.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService],
  imports: [TypeOrmModule.forFeature([User, Identity])]
})
export class AuthModule {}
