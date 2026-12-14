import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/current-user.decorator';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';
import { AuditLogDto, AuditService } from './audit.service';

@ApiTags('Audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api')
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly tenantGuard: TenantGuardService,
  ) {}

  @Get('audit-logs')
  async ownerAuditLogs(
    @CurrentUser() user: CurrentPrincipal,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<AuditLogDto[]> {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'audit-logs');
    return this.auditService.query({
      businessId: p.businessId!,
      action,
      entityType,
      search,
      from,
      to,
    });
  }

  @Get('super-admin/audit-logs')
  async superAdminAuditLogs(
    @CurrentUser() user: CurrentPrincipal,
    @Query('businessId') businessId?: string,
    @Query('actorUserId') actorUserId?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('search') search?: string,
    @Query('traceId') traceId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<AuditLogDto[]> {
    await this.tenantGuard.requireSuperAdmin(user);
    return this.auditService.query({
      businessId,
      actorUserId,
      action,
      entityType,
      search,
      traceId,
      from,
      to,
    });
  }
}
