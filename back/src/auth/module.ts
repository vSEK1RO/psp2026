import { Global, Module } from '@nestjs/common';
import { AuthController } from './controller.js';
import { AuthService } from './service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../repo/user.js';
import { Identity } from '../repo/identity.js';
import { JwtAuth } from './jwt.js';
import { RolesGuard } from './roles.guard.js';

@Global()
@Module({
  controllers: [AuthController],
  providers: [JwtAuth, AuthService, RolesGuard],
  exports: [RolesGuard, JwtAuth],
  imports: [TypeOrmModule.forFeature([User, Identity])]
})
export class AuthModule {}
