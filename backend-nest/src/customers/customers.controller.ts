import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { formatDateOnly, parseDateOnly, todayDateString } from '../common/date.util';
import { IsNotBlank } from '../common/validators';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';

class CustomerRequest {
  @IsNotBlank()
  name!: string;

  @IsNotBlank()
  @Matches(/^\d{10}$/, { message: 'mobile must be a 10-digit number' })
  mobile!: string;

  @IsNotBlank()
  village!: string;
}

function serializeCustomer(c: {
  id: string;
  businessId: string;
  name: string;
  mobile: string;
  village: string;
  createdAt: Date;
  status: string;
  deletedAt: Date | null;
}) {
  return {
    id: c.id,
    businessId: c.businessId,
    name: c.name,
    mobile: c.mobile,
    village: c.village,
    createdAt: formatDateOnly(c.createdAt),
    status: c.status,
    deletedAt: c.deletedAt?.toISOString() ?? null,
  };
}

@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/customers')
export class CustomersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantGuard: TenantGuardService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async list(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'customers');
    const rows = await this.prisma.withTenant(p.businessId, (tx) =>
      tx.customer.findMany({
        where: { businessId: p.businessId!, status: 'ACTIVE' },
        orderBy: { name: 'asc' },
      }),
    );
    return rows.map(serializeCustomer);
  }

  @Get(':id')
  async get(@CurrentUser() user: CurrentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'customers');
    const row = await this.prisma.withTenant(p.businessId, (tx) =>
      tx.customer.findFirst({ where: { id, businessId: p.businessId!, status: 'ACTIVE' } }),
    );
    if (!row) throw ApiException.notFound('Customer not found.');
    return serializeCustomer(row);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@CurrentUser() user: CurrentPrincipal, @Body() req: CustomerRequest, @Req() httpReq: Request) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'customers');
    const mobile = req.mobile.trim();
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const exists = await tx.customer.findFirst({
        where: { businessId: p.businessId!, mobile, status: 'ACTIVE' },
        select: { id: true },
      });
      if (exists) {
        throw ApiException.conflict('A customer with this mobile number already exists in your business.');
      }
      const saved = await tx.customer.create({
        data: {
          businessId: p.businessId!,
          name: req.name.trim(),
          mobile,
          village: req.village.trim(),
          createdAt: parseDateOnly(todayDateString()),
          status: 'ACTIVE',
        },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'CREATE',
        'CUSTOMER',
        saved.id,
        `Added customer ${saved.name} (+91 ${saved.mobile}, ${saved.village})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return serializeCustomer(saved);
    });
  }

  @Put(':id')
  async update(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() req: CustomerRequest,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'customers');
    const mobile = req.mobile.trim();
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const existing = await tx.customer.findFirst({
        where: { id, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (!existing) throw ApiException.notFound('Customer not found.');

      const paidCount = await tx.payment.count({
        where: {
          businessId: p.businessId!,
          booking: { customerId: id, status: 'ACTIVE' },
        },
      });
      if (paidCount > 0) {
        throw ApiException.conflict('Cannot edit a customer with partially or fully paid bookings.');
      }

      const dup = await tx.customer.findFirst({
        where: { businessId: p.businessId!, mobile, status: 'ACTIVE', id: { not: id } },
        select: { id: true },
      });
      if (dup) {
        throw ApiException.conflict('Another customer already uses this mobile number.');
      }

      const saved = await tx.customer.update({
        where: { id },
        data: {
          name: req.name.trim(),
          mobile,
          village: req.village.trim(),
        },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'UPDATE',
        'CUSTOMER',
        saved.id,
        `Updated customer ${saved.name} (+91 ${saved.mobile}, ${saved.village})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return serializeCustomer(saved);
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'customers');
    await this.prisma.withTenant(p.businessId, async (tx) => {
      const existing = await tx.customer.findFirst({
        where: { id, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (!existing) throw ApiException.notFound('Customer not found.');

      const hasBookings = await tx.booking.count({
        where: { customerId: id, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (hasBookings > 0) {
        throw ApiException.conflict('Cannot delete customer with existing load bookings.');
      }

      await tx.customer.update({
        where: { id },
        data: { status: 'INACTIVE', deletedAt: new Date() },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'DELETE',
        'CUSTOMER',
        id,
        `Marked customer ${existing.name} (+91 ${existing.mobile}) as INACTIVE`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
    });
  }
}
