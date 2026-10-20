import { Controller, Post, Res } from '@nestjs/common';
import { accessService } from './access.js';
import { OauthReq, OauthRes } from '../dto.js';
import { ZSerialize, ZBody, ZParam } from 'nest-zod';
import z from 'zod';
import { HttpAdapterHost } from '@nestjs/core';
import { AuthService } from './service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly authService: AuthService,
  ) { }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: unknown) {
    this.adapterHost.httpAdapter.clearCookie(res, 'access-token');
    this.adapterHost.httpAdapter.clearCookie(res, 'refresh-token');
  }

  @Post('oauth/:service')
  @ZSerialize(OauthRes)
  async oauth(
    @ZParam('service', z.string()) service: string,
    @ZBody(OauthReq) body: OauthReq,
    @Res({ passthrough: true }) res: unknown,
  ) {
    const userInfo = await accessService(service, body.code);

    const user = await this.authService.login(userInfo, service)

    this.setCookie(res, 'access-token', 'jwt'); // TODO
    this.setCookie(res, 'refresh-token', 'jwt'); // TODO

    return { user };
  }

  setCookie(res: unknown, cookie: string, val: string) {
    this.adapterHost.httpAdapter.setCookie(res, cookie, val, {
      secure: true,
    });
  }
}
