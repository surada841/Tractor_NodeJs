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
import { Type } from 'class-transformer';
import { IsDateString, IsNumber, Min } from 'class-validator';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { formatDateOnly, parseDateOnly, toMoneyNumber } from '../common/date.util';
import { IsNotBlank } from '../common/validators';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';

class ExpenseRequest {
  @IsDateString()
  date!: string;

  @IsNotBlank()
  type!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsNotBlank()
  description!: string;
}

function serializeExpense(e: {
  id: string;
  businessId: string;
  expenseDate: Date;
  type: string;
  amount: { toString(): string };
  description: string;
  status: string;
  deletedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: e.id,
    businessId: e.businessId,
    expenseDate: formatDateOnly(e.expenseDate),
    type: e.type,
    amount: toMoneyNumber(e.amount),
    description: e.description,
    status: e.status,
    deletedAt: e.deletedAt?.toISOString() ?? null,
    createdAt: e.createdAt.toISOString(),
  };
}

@ApiTags('Expenses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/expenses')
export class ExpensesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantGuard: TenantGuardService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async list(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'expenses');
    const rows = await this.prisma.withTenant(p.businessId, (tx) =>
      tx.vehicleExpense.findMany({
        where: { businessId: p.businessId!, status: 'ACTIVE' },
        orderBy: { expenseDate: 'desc' },
      }),
    );
    return rows.map(serializeExpense);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@CurrentUser() user: CurrentPrincipal, @Body() req: ExpenseRequest, @Req() httpReq: Request) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'expenses');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const saved = await tx.vehicleExpense.create({
        data: {
          businessId: p.businessId!,
          expenseDate: parseDateOnly(req.date),
          type: req.type.trim().toUpperCase(),
          amount: req.amount.toFixed(2),
          description: req.description.trim(),
          status: 'ACTIVE',
        },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'CREATE',
        'EXPENSE',
        saved.id,
        `Added expense ${saved.type} of Rs. ${saved.amount.toString()} (${saved.description}, Date: ${formatDateOnly(saved.expenseDate)})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return serializeExpense(saved);
    });
  }

  @Put(':id')
  async update(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() req: ExpenseRequest,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'expenses');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const existing = await tx.vehicleExpense.findFirst({
        where: { id, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (!existing) throw ApiException.notFound('Expense not found.');

      const saved = await tx.vehicleExpense.update({
        where: { id },
        data: {
          expenseDate: parseDateOnly(req.date),
          type: req.type.trim().toUpperCase(),
          amount: req.amount.toFixed(2),
          description: req.description.trim(),
        },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'UPDATE',
        'EXPENSE',
        saved.id,
        `Updated expense ${saved.type} to Rs. ${saved.amount.toString()} (${saved.description}, Date: ${formatDateOnly(saved.expenseDate)})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return serializeExpense(saved);
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'expenses');
    await this.prisma.withTenant(p.businessId, async (tx) => {
      const existing = await tx.vehicleExpense.findFirst({
        where: { id, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (!existing) throw ApiException.notFound('Expense not found.');

      await tx.vehicleExpense.update({
        where: { id },
        data: { status: 'INACTIVE', deletedAt: new Date() },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'DELETE',
        'EXPENSE',
        id,
        `Marked expense ${existing.type} of Rs. ${existing.amount.toString()} as INACTIVE`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
    });
  }
}
