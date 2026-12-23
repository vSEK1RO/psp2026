import { Controller, Cookies, HttpCode, Post, Res } from '@nestjs/common';
import { accessService } from './access.js';
import { OauthReq, OauthRes } from '../dto.js';
import { ZSerialize, ZBody, ZParam } from 'nest-zod';
import z from 'zod';
import { HttpAdapterHost } from '@nestjs/core';
import { AuthService } from './service.js';
import { Public, TokenPair, TokenService } from '@nestjs/authentication';

const isProd = process.env.NODE_ENV === 'production';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly authService: AuthService,
    private readonly tokenService: TokenService,
  ) { }

  @Public()
  @Post('logout')
  @HttpCode(200)
  async logout(
    @Cookies('refresh-token') rt: string | undefined,
    @Res({ passthrough: true }) res: unknown,
  ) {
    if (rt) {
      await this.tokenService.revoke(rt);
    }
    this.clearCookie(res, 'access-token', '/');
    this.clearCookie(res, 'refresh-token', '/api/auth/refresh');
  }

  @Public()
  @Post('oauth/:service')
  @ZSerialize(OauthRes)
  async oauth(
    @ZParam('service', z.string()) service: string,
    @ZBody(OauthReq) body: OauthReq,
    @Res({ passthrough: true }) res: unknown,
  ) {
    const userInfo = await accessService(service, body.code);
    const user = await this.authService.login(userInfo, service)

    const tokens = await this.tokenService.issue('' + user.id)
    this.setTokens(res, tokens)

    return { user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Cookies('refresh-token') rt: string,
    @Res({ passthrough: true }) res: unknown,
  ) {
    const tokens = await this.tokenService.refresh(rt)
    this.setTokens(res, tokens)
  }

  setTokens(res: unknown, tokens: TokenPair) {
    this.setCookie(res, 'access-token', tokens.accessToken, '/');
    this.setCookie(res, 'refresh-token', tokens.refreshToken, '/api/auth/refresh');
  }

  setCookie(res: unknown, cookie: string, val: string, path: string) {
    this.adapterHost.httpAdapter.setCookie(res, cookie, val, {
      secure: isProd,
      httpOnly: true,
      sameSite: 'strict',
      path,
    });
  }

  clearCookie(res: unknown, cookie: string, path: string) {
    this.adapterHost.httpAdapter.clearCookie(res, cookie, {
      secure: isProd,
      httpOnly: true,
      sameSite: 'strict',
      path,
    });
  }
}
