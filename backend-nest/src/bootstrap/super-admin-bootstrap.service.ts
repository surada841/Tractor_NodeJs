import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { loadAppConfig } from '../config/app.config';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class SuperAdminBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(SuperAdminBootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const existing = await this.prisma.user.findFirst({
      where: { role: 'SUPER_ADMIN' },
      select: { id: true },
    });
    if (existing) {
      return;
    }

    const cfg = loadAppConfig();
    const isProdLike = ['preprod', 'prod', 'production'].includes(cfg.nodeEnv.toLowerCase());
    if (!cfg.bootstrap.adminPassword || cfg.bootstrap.adminPassword.trim() === '') {
      if (isProdLike) {
        throw new Error('APP_BOOTSTRAP_ADMIN_PASSWORD must be set in preprod/production.');
      }
      this.logger.warn('Skipping SUPER_ADMIN bootstrap: APP_BOOTSTRAP_ADMIN_PASSWORD is empty.');
      return;
    }

    const passwordHash = await bcrypt.hash(cfg.bootstrap.adminPassword, 10);
    const admin = await this.prisma.user.create({
      data: {
        name: cfg.bootstrap.adminName,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        email: cfg.bootstrap.adminEmail.trim().toLowerCase(),
        mobile: cfg.bootstrap.adminMobile.trim(),
        passwordHash,
      },
    });
    this.logger.log(`Bootstrapped initial SUPER_ADMIN account: ${admin.email}`);
  }
}
