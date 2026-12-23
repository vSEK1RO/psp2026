import { Inject, Injectable, type ExecutionContext } from '@nestjs/common';
import {
  AUTHENTICATION_MODULE_OPTIONS,
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
  JwtVerifier,
  type AuthenticationModuleOptions,
  type JwtClaims,
} from '@nestjs/authentication';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../repo/user.js';

@Injectable()
export class JwtAuth extends AuthenticationProvider<User, JwtClaims> {
  private readonly verifier: JwtVerifier;

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @Inject(AUTHENTICATION_MODULE_OPTIONS)
    options: AuthenticationModuleOptions,
    registry: AuthenticationRegistry,
  ) {
    super();

    const accessToken = options.accessToken;
    if (!accessToken) {
      throw new Error('AuthenticationModule: accessToken options are required');
    }

    this.verifier = new JwtVerifier({
      key: accessToken.key,
      issuer: accessToken.issuer,
      audience: accessToken.audience,
      ...(accessToken.alg ? { algorithms: [accessToken.alg] } : {}),
    });

    registry.registerProvider(this);
  }

  async authenticate(context: ExecutionContext) {
    const result = await this.verifyCookie(this.header(context, 'cookie'));
    return result ? { user: result.user, session: result.claims } : null;
  }

  async userFromCookieHeader(cookieHeader: string | undefined) {
    const result = await this.verifyCookie(cookieHeader);
    return result?.user ?? null;
  }

  private async verifyCookie(cookieHeader: string | undefined) {
    const token = this.readCookie(cookieHeader, 'access-token');
    if (!token) {
      return null;
    }

    const claims = await this.verifier.verify(token);
    const user = await this.usersRepository.findOneBy({ id: Number(claims.sub) });

    if (!user) {
      throw new AuthenticationError('unknown subject', {
        code: 'invalid_token',
        challenge: 'Bearer realm="store", error="invalid_token"',
      });
    }

    return { user, claims };
  }

  private readCookie(header: string | undefined, name: string) {
    if (!header) {
      return undefined;
    }

    for (const part of header.split(';')) {
      const separator = part.indexOf('=');
      if (separator === -1) {
        continue;
      }

      if (part.slice(0, separator).trim() === name) {
        return decodeURIComponent(part.slice(separator + 1).trim());
      }
    }

    return undefined;
  }
}
