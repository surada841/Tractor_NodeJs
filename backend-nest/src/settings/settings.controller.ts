import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { IsNotBlank } from '../common/validators';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';

class UpdateMobileRequest {
  @IsNotBlank()
  @Matches(/^\d{10}$/, { message: 'mobile must be a 10-digit number' })
  mobile!: string;
}

@ApiTags('Business Settings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/settings')
export class BusinessSettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantGuard: TenantGuardService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async get(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'settings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const entity = await tx.businessSettings.findUnique({ where: { businessId: p.businessId! } });
      if (!entity) {
        throw ApiException.notFound('Business settings not found.');
      }
      return entity;
    });
  }

  @Put()
  async updateMobile(
    @CurrentUser() user: CurrentPrincipal,
    @Body() req: UpdateMobileRequest,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'settings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const entity = await tx.businessSettings.findUnique({ where: { businessId: p.businessId! } });
      if (!entity) {
        throw ApiException.notFound('Business settings not found.');
      }
      const oldMobile = entity.mobile;
      const saved = await tx.businessSettings.update({
        where: { businessId: p.businessId! },
        data: { mobile: req.mobile.trim() },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'UPDATE',
        'BUSINESS_SETTINGS',
        p.businessId,
        JSON.stringify({ mobile: { old: oldMobile, new: saved.mobile } }),
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return saved;
    });
  }
}

@ApiTags('Platform Support')
@Controller('api/platform/support')
export class PlatformSupportController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getSupport() {
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    if (!ps) {
      return {
        platformName: 'Tractor Expo',
        supportEmail: 'support@tractorsaas.in',
        supportPhone: '9000000001',
        allowSelfRegistration: true,
      };
    }
    return {
      platformName: ps.platformName,
      supportEmail: ps.supportEmail,
      supportPhone: ps.supportPhone,
      allowSelfRegistration: ps.allowSelfRegistration,
    };
  }
}
