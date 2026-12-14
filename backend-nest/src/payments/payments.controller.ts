import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Booking, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import Decimal from 'decimal.js';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { formatDateOnly, parseDateOnly, toDecimal, toMoneyNumber } from '../common/date.util';
import { IsNotBlank } from '../common/validators';
import { PrismaService } from '../database/prisma.service';
import { ReceiptService } from '../receipts/receipt.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';
import { BulkAllocationService } from './bulk-allocation.service';

class SinglePaymentRequest {
  @IsUUID()
  bookingId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsDateString()
  date!: string;

  @IsNotBlank()
  mode!: string;

  @IsOptional()
  notes?: string;
}

class BulkPaymentRequest {
  @IsUUID()
  customerId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsDateString()
  date!: string;

  @IsNotBlank()
  mode!: string;

  @IsOptional()
  notes?: string;
}

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/payments')
export class PaymentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly allocator: BulkAllocationService,
    private readonly receiptService: ReceiptService,
    private readonly tenantGuard: TenantGuardService,
    private readonly auditService: AuditService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async recordSingle(
    @CurrentUser() user: CurrentPrincipal,
    @Body() req: SinglePaymentRequest,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM bookings WHERE id = ${req.bookingId}::uuid AND business_id = ${p.businessId!}::uuid AND status = 'ACTIVE' FOR UPDATE
      `;
      if (locked.length === 0) throw ApiException.notFound('Booking not found.');

      const booking = await tx.booking.findUniqueOrThrow({ where: { id: req.bookingId } });
      const agg = await tx.payment.aggregate({ where: { bookingId: booking.id }, _sum: { amount: true } });
      const paid = toDecimal(agg._sum.amount);
      const remaining = toDecimal(booking.totalAmount).minus(paid);
      const reqAmount = toDecimal(req.amount);

      if (reqAmount.gt(remaining)) {
        throw ApiException.unprocessable(
          `Payment cannot exceed booking remaining balance (${remaining.toFixed(2)}).`,
        );
      }

      const pay = await tx.payment.create({
        data: {
          businessId: p.businessId!,
          bookingId: booking.id,
          amount: reqAmount.toFixed(2),
          paymentDate: parseDateOnly(req.date),
          mode: req.mode.trim().toUpperCase(),
          notes: req.notes?.trim() || 'Load payment',
        },
      });

      const rcp = await this.receiptService.mintReceipt(tx, {
        businessId: p.businessId!,
        ownerId: p.userId,
        booking,
        payment: pay,
        amountPaidThisTx: reqAmount,
        totalPaidAfterTx: paid.plus(reqAmount),
        paymentMode: pay.mode,
        txDate: pay.paymentDate,
      });

      const custLabel = await this.customerLabel(tx, booking.customerId, p.businessId!);
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'CREATE',
        'PAYMENT',
        pay.id,
        `Recorded payment of Rs. ${pay.amount.toString()} via ${pay.mode} for customer ${custLabel} on booking #${booking.loadNumber} (Receipt: ${rcp.transactionId}, Date: ${formatDateOnly(pay.paymentDate)}, Notes: ${pay.notes ?? ''})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );

      return {
        id: pay.id,
        bookingId: pay.bookingId,
        amount: toMoneyNumber(pay.amount),
        date: formatDateOnly(pay.paymentDate),
        mode: pay.mode,
        notes: pay.notes,
        source: 'booking',
        transactionId: rcp.transactionId,
      };
    });
  }

  @Get('bulk')
  async listBulk(@CurrentUser() user: CurrentPrincipal, @Query('customerId') customerId?: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'customers');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const rows = await tx.bulkPayment.findMany({
        where: {
          businessId: p.businessId!,
          ...(customerId ? { customerId } : {}),
        },
        orderBy: { paymentDate: 'desc' },
      });

      return Promise.all(
        rows.map(async (bp) => {
          const pays = await tx.payment.findMany({ where: { bulkPaymentId: bp.id } });
          return {
            id: bp.id,
            customerId: bp.customerId,
            amount: toMoneyNumber(bp.amount),
            date: formatDateOnly(bp.paymentDate),
            mode: bp.mode,
            notes: bp.notes,
            allocations: pays.map((pay) => ({
              bookingId: pay.bookingId,
              amount: toMoneyNumber(pay.amount),
              transactionId: pay.transactionId,
            })),
          };
        }),
      );
    });
  }

  @Post('bulk')
  @HttpCode(HttpStatus.CREATED)
  async recordBulk(
    @CurrentUser() user: CurrentPrincipal,
    @Body() req: BulkPaymentRequest,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const lockedIds = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM bookings
        WHERE business_id = ${p.businessId!}::uuid AND customer_id = ${req.customerId}::uuid AND status = 'ACTIVE'
        ORDER BY booking_date ASC, id ASC
        FOR UPDATE
      `;
      const bookings: Booking[] =
        lockedIds.length === 0
          ? []
          : await tx.booking.findMany({
              where: { id: { in: lockedIds.map((r) => r.id) } },
            });

      const paidMap = new Map<string, Decimal>();
      const bookingMap = new Map<string, Booking>();
      for (const b of bookings) {
        const agg = await tx.payment.aggregate({ where: { bookingId: b.id }, _sum: { amount: true } });
        paidMap.set(b.id, toDecimal(agg._sum.amount));
        bookingMap.set(b.id, b);
      }

      const plan = this.allocator.calculate(req.amount, bookings, paidMap);
      const payDate = parseDateOnly(req.date);
      const bp = await tx.bulkPayment.create({
        data: {
          businessId: p.businessId!,
          customerId: req.customerId,
          amount: toDecimal(req.amount).toFixed(2),
          paymentDate: payDate,
          mode: req.mode.trim().toUpperCase(),
          notes: req.notes?.trim() ? req.notes.trim() : 'Bulk settlement',
        },
      });

      const allocs: Array<{ bookingId: string; amount: number; transactionId: string }> = [];
      for (const item of plan) {
        const b = bookingMap.get(item.bookingId)!;
        const pay = await tx.payment.create({
          data: {
            businessId: p.businessId!,
            bookingId: b.id,
            bulkPaymentId: bp.id,
            amount: item.amount.toFixed(2),
            paymentDate: payDate,
            mode: bp.mode,
            notes: bp.notes,
          },
        });
        const rcp = await this.receiptService.mintReceipt(tx, {
          businessId: p.businessId!,
          ownerId: p.userId,
          booking: b,
          payment: pay,
          amountPaidThisTx: item.amount,
          totalPaidAfterTx: item.alreadyPaidBefore.plus(item.amount),
          paymentMode: bp.mode,
          txDate: payDate,
        });
        allocs.push({
          bookingId: b.id,
          amount: toMoneyNumber(item.amount),
          transactionId: rcp.transactionId,
        });
      }

      const custLabel = await this.customerLabel(tx, req.customerId, p.businessId!);
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'CREATE',
        'BULK_PAYMENT',
        bp.id,
        `Recorded bulk payment of Rs. ${bp.amount.toString()} via ${bp.mode} for customer ${custLabel} across ${allocs.length} booking(s) (Date: ${formatDateOnly(bp.paymentDate)}, Notes: ${bp.notes ?? ''})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );

      return {
        id: bp.id,
        customerId: bp.customerId,
        amount: toMoneyNumber(bp.amount),
        date: formatDateOnly(bp.paymentDate),
        mode: bp.mode,
        notes: bp.notes,
        allocations: allocs,
      };
    });
  }

  private async customerLabel(tx: Prisma.TransactionClient, customerId: string, businessId: string): Promise<string> {
    const c = await tx.customer.findFirst({ where: { id: customerId, businessId, status: 'ACTIVE' } });
    return c ? `${c.name} (+91 ${c.mobile}, ${c.village})` : customerId;
  }
}
