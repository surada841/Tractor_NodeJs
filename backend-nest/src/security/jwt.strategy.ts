import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { loadAppConfig } from '../config/app.config';
import { CurrentPrincipal } from './current-principal.interface';

export interface JwtPayload {
  sub: string;
  role: string;
  businessId?: string;
  email?: string;
  name?: string;
  iss?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    const config = loadAppConfig();
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.secret,
      algorithms: ['HS256'],
    });
  }

  validate(payload: JwtPayload): CurrentPrincipal {
    return {
      userId: payload.sub,
      role: payload.role,
      businessId: payload.businessId && payload.businessId.trim() !== '' ? payload.businessId : null,
      email: payload.email ?? '',
      name: payload.name ?? '',
    };
  }
}
