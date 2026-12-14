import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { loadAppConfig } from '../config/app.config';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtStrategy } from './jwt.strategy';
import { TenantGuardService } from './tenant-guard.service';

@Global()
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: () => {
        const cfg = loadAppConfig();
        if (Buffer.byteLength(cfg.jwt.secret, 'utf8') < 32) {
          throw new Error('APP_JWT_SECRET / JWT_SECRET must be at least 32 bytes.');
        }
        return {
          secret: cfg.jwt.secret,
          signOptions: {
            algorithm: 'HS256',
            issuer: 'tractor-expo',
            expiresIn: `${cfg.jwt.ttlHours}h`,
          },
        };
      },
    }),
  ],
  providers: [JwtStrategy, JwtAuthGuard, TenantGuardService],
  exports: [JwtModule, PassportModule, JwtAuthGuard, TenantGuardService],
})
export class SecurityModule {}
