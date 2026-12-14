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
import { Booking, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsNumber, IsOptional, IsUUID, Min, ValidateNested } from 'class-validator';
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

class InitialPaymentInput {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsNotBlank()
  mode!: string;

  @IsOptional()
  notes?: string;
}

class BookingRequest {
  @IsUUID()
  customerId!: string;

  @IsDateString()
  bookingDate!: string;

  @IsNotBlank()
  material!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  loads!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  pricePerLoad!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  totalAmount?: number;

  @IsOptional()
  deliveryStatus?: string;

  @IsOptional()
  vehicleInfo?: string;

  @IsOptional()
  remarks?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => InitialPaymentInput)
  initialPayment?: InitialPaymentInput;
}

@ApiTags('Bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/bookings')
export class BookingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly receiptService: ReceiptService,
    private readonly tenantGuard: TenantGuardService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async list(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const bookings = await tx.booking.findMany({
        where: { businessId: p.businessId!, status: 'ACTIVE' },
        orderBy: { bookingDate: 'desc' },
      });
      return Promise.all(bookings.map((b) => this.toDto(tx, b)));
    });
  }

  @Get(':id')
  async get(@CurrentUser() user: CurrentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const b = await tx.booking.findFirst({ where: { id, businessId: p.businessId!, status: 'ACTIVE' } });
      if (!b) throw ApiException.notFound('Booking not found.');
      return this.toDto(tx, b);
    });
  }

  @Get(':id/payments')
  async payments(@CurrentUser() user: CurrentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const b = await tx.booking.findFirst({ where: { id, businessId: p.businessId!, status: 'ACTIVE' } });
      if (!b) throw ApiException.notFound('Booking not found.');
      const pays = await tx.payment.findMany({
        where: { businessId: p.businessId!, bookingId: id },
        orderBy: { paymentDate: 'asc' },
      });
      return pays.map((pay) => ({
        id: pay.id,
        businessId: pay.businessId,
        bookingId: pay.bookingId,
        bulkPaymentId: pay.bulkPaymentId,
        amount: toMoneyNumber(pay.amount),
        paymentDate: formatDateOnly(pay.paymentDate),
        mode: pay.mode,
        notes: pay.notes,
        transactionId: pay.transactionId,
      }));
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@CurrentUser() user: CurrentPrincipal, @Body() req: BookingRequest, @Req() httpReq: Request) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const customer = await tx.customer.findFirst({
        where: { id: req.customerId, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (!customer) throw ApiException.notFound('Customer not found.');

      const computedTotal = toDecimal(req.pricePerLoad).times(req.loads);
      const total = req.totalAmount !== undefined ? toDecimal(req.totalAmount) : computedTotal;

      if (req.initialPayment && toDecimal(req.initialPayment.amount).gt(total)) {
        throw ApiException.unprocessable('Initial advance payment cannot exceed booking total amount.');
      }

      const maxRow = await tx.booking.aggregate({
        where: { businessId: p.businessId! },
        _max: { loadNumber: true },
      });
      const nextLoadNum = (maxRow._max.loadNumber ?? 0) + 1;
      const bookingDate = parseDateOnly(req.bookingDate);

      const b = await tx.booking.create({
        data: {
          businessId: p.businessId!,
          customerId: req.customerId,
          loadNumber: nextLoadNum,
          bookingDate,
          material: req.material.trim().toUpperCase(),
          loads: req.loads,
          pricePerLoad: toDecimal(req.pricePerLoad).toFixed(2),
          totalAmount: total.toFixed(2),
          deliveryStatus: req.deliveryStatus?.toUpperCase() === 'COMPLETED' ? 'COMPLETED' : 'PENDING',
          vehicleInfo: req.vehicleInfo ?? null,
          remarks: req.remarks ?? null,
          status: 'ACTIVE',
        },
      });

      if (req.initialPayment) {
        const payAmount = toDecimal(req.initialPayment.amount);
        const pay = await tx.payment.create({
          data: {
            businessId: p.businessId!,
            bookingId: b.id,
            amount: payAmount.toFixed(2),
            paymentDate: bookingDate,
            mode: req.initialPayment.mode.toUpperCase(),
            notes: req.initialPayment.notes ?? 'Initial advance',
          },
        });
        await this.receiptService.mintReceipt(tx, {
          businessId: p.businessId!,
          ownerId: p.userId,
          booking: b,
          payment: pay,
          amountPaidThisTx: payAmount,
          totalPaidAfterTx: payAmount,
          paymentMode: pay.mode,
          txDate: pay.paymentDate,
        });
      }

      const custLabel = `${customer.name} (+91 ${customer.mobile}, ${customer.village})`;
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'CREATE',
        'BOOKING',
        b.id,
        `Created booking #${b.loadNumber} for customer ${custLabel} — ${b.material} (${b.loads} load(s), Total: Rs. ${b.totalAmount.toString()}, Date: ${formatDateOnly(b.bookingDate)})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return this.toDto(tx, b);
    });
  }

  @Put(':id')
  async update(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() req: BookingRequest,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM bookings WHERE id = ${id}::uuid AND business_id = ${p.businessId!}::uuid AND status = 'ACTIVE' FOR UPDATE
      `;
      if (locked.length === 0) throw ApiException.notFound('Booking not found.');

      const total =
        req.totalAmount !== undefined
          ? toDecimal(req.totalAmount)
          : toDecimal(req.pricePerLoad).times(req.loads);
      const paid = await this.sumPaid(tx, id);
      if (paid.gt(0)) {
        throw ApiException.conflict('Cannot edit a booking after payment has been recorded.');
      }
      if (total.lt(paid)) {
        throw ApiException.unprocessable(`Booking total amount cannot be less than already paid amount (${paid.toFixed(2)}).`);
      }

      const updated = await tx.booking.update({
        where: { id },
        data: {
          bookingDate: parseDateOnly(req.bookingDate),
          material: req.material.trim().toUpperCase(),
          loads: req.loads,
          pricePerLoad: toDecimal(req.pricePerLoad).toFixed(2),
          totalAmount: total.toFixed(2),
          ...(req.deliveryStatus !== undefined
            ? { deliveryStatus: req.deliveryStatus.toUpperCase() === 'COMPLETED' ? 'COMPLETED' : 'PENDING' }
            : {}),
          vehicleInfo: req.vehicleInfo ?? null,
          remarks: req.remarks ?? null,
        },
      });

      const custLabel = await this.customerLabel(tx, updated.customerId, p.businessId!);
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'UPDATE',
        'BOOKING',
        updated.id,
        `Updated booking #${updated.loadNumber} for customer ${custLabel}: ${updated.material} (${updated.loads} load(s), Total: Rs. ${updated.totalAmount.toString()}, Delivery: ${updated.deliveryStatus})`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return this.toDto(tx, updated);
    });
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  async completeDelivery(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const existing = await tx.booking.findFirst({ where: { id, businessId: p.businessId!, status: 'ACTIVE' } });
      if (!existing) throw ApiException.notFound('Booking not found.');

      const updated = await tx.booking.update({
        where: { id },
        data: { deliveryStatus: 'COMPLETED' },
      });
      const custLabel = await this.customerLabel(tx, updated.customerId, p.businessId!);
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'COMPLETE_DELIVERY',
        'BOOKING',
        updated.id,
        `Completed delivery for customer ${custLabel} on booking #${updated.loadNumber} (${updated.material}, ${updated.loads} load(s))`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return this.toDto(tx, updated);
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    await this.prisma.withTenant(p.businessId, async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM bookings WHERE id = ${id}::uuid AND business_id = ${p.businessId!}::uuid AND status = 'ACTIVE' FOR UPDATE
      `;
      if (locked.length === 0) throw ApiException.notFound('Booking not found.');

      const b = await tx.booking.findUniqueOrThrow({ where: { id } });
      const paid = await this.sumPaid(tx, id);
      const total = toDecimal(b.totalAmount);
      const isPartial = paid.gt(0) && paid.lt(total);
      if (isPartial) {
        throw ApiException.conflict(
          'Cannot delete a partially paid booking. Complete the remaining payment or leave it unpaid.',
        );
      }

      const custLabel = await this.customerLabel(tx, b.customerId, p.businessId!);
      await tx.booking.update({
        where: { id },
        data: { status: 'INACTIVE', deletedAt: new Date() },
      });
      await this.auditService.record(
        p.userId,
        p.role,
        p.businessId,
        'DELETE',
        'BOOKING',
        id,
        `Deleted booking #${b.loadNumber} for customer ${custLabel} (${b.material}, Rs. ${b.totalAmount.toString()}) — marked INACTIVE`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
    });
  }

  private async sumPaid(tx: Prisma.TransactionClient, bookingId: string): Promise<Decimal> {
    const agg = await tx.payment.aggregate({
      where: { bookingId },
      _sum: { amount: true },
    });
    return toDecimal(agg._sum.amount);
  }

  private async customerLabel(tx: Prisma.TransactionClient, customerId: string, businessId: string): Promise<string> {
    const c = await tx.customer.findFirst({ where: { id: customerId, businessId, status: 'ACTIVE' } });
    return c ? `${c.name} (+91 ${c.mobile}, ${c.village})` : customerId;
  }

  private async toDto(tx: Prisma.TransactionClient, b: Booking) {
    const paid = await this.sumPaid(tx, b.id);
    const total = toDecimal(b.totalAmount);
    const remaining = Decimal.max(0, total.minus(paid));
    const payStatus = paid.gte(total) ? 'PAID' : paid.gt(0) ? 'PARTIAL' : 'UNPAID';
    return {
      id: b.id,
      customerId: b.customerId,
      loadNumber: b.loadNumber,
      bookingDate: formatDateOnly(b.bookingDate),
      material: b.material,
      loads: b.loads,
      pricePerLoad: toMoneyNumber(b.pricePerLoad),
      totalAmount: toMoneyNumber(b.totalAmount),
      paidAmount: toMoneyNumber(paid),
      remainingAmount: toMoneyNumber(remaining),
      paymentStatus: payStatus,
      deliveryStatus: b.deliveryStatus,
      vehicleInfo: b.vehicleInfo,
      remarks: b.remarks,
    };
  }
}
