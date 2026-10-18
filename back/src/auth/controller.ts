import { Controller, Get, Post, Res } from "@nestjs/common";
import { accessService } from "./access.js";
import { OauthReq, OauthRes } from "../dto.js";
import { ZSerialize, ZBody, ZParam } from "nest-zod";
import z from 'zod'
import { HttpAdapterHost } from "@nestjs/core";

@Controller('auth')
export class AuthController {
  constructor(private readonly adapterHost: HttpAdapterHost) { }

  @Get('logout')
  logout(
    @Res({ passthrough: true }) res: unknown
  ) {
    this.adapterHost.httpAdapter.clearCookie(res, 'access-token');
    this.adapterHost.httpAdapter.clearCookie(res, 'refresh-token');
    return 1
  }

  @Post('oauth/:service')
  @ZSerialize(OauthRes)
  async oauth(
    @ZParam('service', z.string()) service: string,
    @ZBody(OauthReq) body: OauthReq,
    @Res({ passthrough: true }) res: unknown
  ) {
    const user = await accessService(service, body.code)

    // TODO insert user into bd

    this.setCookie(res, 'access-token', 'jwt') // TODO
    this.setCookie(res, 'refresh-token', 'jwt') // TODO

    return {
      user: { id: 'need to insert into bd', ...user } // TODO
    }
  }

  setCookie(res: unknown, cookie: string, val: string) {
    this.adapterHost.httpAdapter.setCookie(res, cookie, val, {
      secure: true
    })
  }
}
