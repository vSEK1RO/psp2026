import { Injectable } from '@nestjs/common';
import { User } from '../repo/user.js';
import { DataSource } from 'typeorm';
import { UserInfo } from './access.js';
import { Identity } from '../repo/identity.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource
  ) { }

  async login(userInfo: UserInfo, service: string) {

    let identity: Identity | null

    await this.dataSource.transaction(async (manager) => {
      identity = await manager.findOneBy(Identity, { service, sub: userInfo.sub });

      if (!identity) {
        const user = manager.create(User, {
          email: userInfo.email,
          name: userInfo.name,
          picture: userInfo.picture,
          role: 'user',
        });

        await manager.save(user)

        identity = manager.create(Identity, { service, sub: userInfo.sub, user })

        await manager.save(identity)
      }
    })

    return identity!.user
  }
}
