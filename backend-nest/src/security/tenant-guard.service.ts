import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api.exception';
import { formatDateOnly, todayDateString } from '../common/date.util';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal, isBusinessOwner, isSuperAdmin } from './current-principal.interface';

@Injectable()
export class TenantGuardService {
  constructor(private readonly prisma: PrismaService) {}

  async requireAuthenticated(principal: CurrentPrincipal | undefined): Promise<CurrentPrincipal> {
    if (!principal || !principal.userId) {
      throw ApiException.unauthorized('Authentication required.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: principal.userId } });
    if (!user) {
      throw ApiException.unauthorized('Account no longer exists.');
    }
    if (user.status !== 'ACTIVE') {
      throw ApiException.forbidden('USER_DEACTIVATED', 'User deactivated');
    }

    if (isBusinessOwner(principal)) {
      if (!principal.businessId) {
        throw ApiException.forbidden('NO_BUSINESS', 'No business workspace assigned.');
      }
      const biz = await this.prisma.business.findUnique({ where: { id: principal.businessId } });
      if (!biz || biz.status !== 'ACTIVE') {
        throw ApiException.forbidden('USER_DEACTIVATED', 'User deactivated');
      }

      const todayStr = todayDateString();
      const sub = await this.prisma.businessSubscription.findFirst({
        where: { businessId: biz.id },
        orderBy: { expiresAt: 'desc' },
      });
      if (!sub || sub.status !== 'ACTIVE' || formatDateOnly(sub.expiresAt) < todayStr) {
        throw ApiException.forbidden('USER_DEACTIVATED', 'User deactivated');
      }
    }

    return principal;
  }

  async requireBusinessOwner(
    principal: CurrentPrincipal | undefined,
    moduleKey?: string | null,
  ): Promise<CurrentPrincipal> {
    const p = await this.requireAuthenticated(principal);
    if (!isBusinessOwner(p)) {
      throw ApiException.forbidden('FORBIDDEN', 'Business Owner access required.');
    }
    if (moduleKey && moduleKey.trim() !== '') {
      const mod = await this.prisma.ownerModuleAccess.findUnique({ where: { moduleKey } });
      if (mod && !mod.isEnabled) {
        throw ApiException.forbidden('MODULE_RESTRICTED', 'Module access restricted by Super Admin.');
      }
    }
    return p;
  }

  async requireSuperAdmin(principal: CurrentPrincipal | undefined): Promise<CurrentPrincipal> {
    const p = await this.requireAuthenticated(principal);
    if (!isSuperAdmin(p)) {
      throw ApiException.forbidden('FORBIDDEN', 'Super Admin access required.');
    }
    return p;
  }
}
