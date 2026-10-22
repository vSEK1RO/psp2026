import { Controller, Get, NotFoundException, } from '@nestjs/common';
import { ZSerialize, ZParam } from 'nest-zod';
import { UserProfileDTO } from '../dto.js'
import { Repository } from 'typeorm';
import { User } from '../repo/user.js';
import z from 'zod';
import { InjectRepository } from '@nestjs/typeorm';
import { Public } from '@nestjs/authentication';

@Controller('user')
export class UserController {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>
  ) { }

  @Public()
  @Get(':id')
  @ZSerialize(UserProfileDTO)
  async profile(@ZParam('id', z.coerce.number()) id: number): Promise<UserProfileDTO> {
    const user = await this.userRepo.findOneBy({ id })

    if (!user) {
      throw new NotFoundException(`User not found`)
    }

    return {
      ...user,
      elo: 727,
      wins: 727,
      losses: 727,
    }
  }
}
