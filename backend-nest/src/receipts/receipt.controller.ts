import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { Request, Response } from 'express';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { IsNotBlank } from '../common/validators';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';
import { ReceiptService } from './receipt.service';

class AmendmentRequest {
  @IsNotBlank()
  reason!: string;

  @IsOptional()
  amendmentDetails?: string;
}

class CancelRequest {
  @IsOptional()
  reason?: string;
}

@ApiTags('Receipts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/receipts')
export class ReceiptController {
  constructor(
    private readonly receiptService: ReceiptService,
    private readonly tenantGuard: TenantGuardService,
  ) {}

  @Get()
  async search(
    @CurrentUser() user: CurrentPrincipal,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('loadNumber') loadNumber?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('sort') sort = 'newest',
    @Query('page') page = '1',
    @Query('size') size = '10',
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.receiptService.search({
      businessId: p.businessId!,
      search,
      from,
      to,
      loadNumber: loadNumber ? parseInt(loadNumber, 10) : undefined,
      paymentStatus,
      sort,
      page: parseInt(page, 10) || 1,
      size: parseInt(size, 10) || 10,
    });
  }

  @Post('booking/:bookingId')
  @HttpCode(HttpStatus.OK)
  async issueForBooking(
    @CurrentUser() user: CurrentPrincipal,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.receiptService.issueOrGetForBooking(p.businessId!, p.userId, bookingId);
  }

  @Get(':transactionId')
  async get(@CurrentUser() user: CurrentPrincipal, @Param('transactionId') transactionId: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.receiptService.getByTransactionId(p.businessId!, transactionId);
  }

  @Get(':transactionId/pdf')
  async pdf(
    @CurrentUser() user: CurrentPrincipal,
    @Param('transactionId') transactionId: string,
    @Res() res: Response,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    const bytes = await this.receiptService.getPdfBytes(p.businessId!, transactionId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${transactionId}.pdf"`);
    res.send(bytes);
  }

  @Get(':transactionId/qr')
  async qr(
    @CurrentUser() user: CurrentPrincipal,
    @Param('transactionId') transactionId: string,
    @Res() res: Response,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    const png = await this.receiptService.getQrPngBytes(p.businessId!, transactionId);
    res.setHeader('Content-Type', 'image/png');
    res.send(png);
  }

  @Get(':transactionId/whatsapp')
  async whatsapp(@CurrentUser() user: CurrentPrincipal, @Param('transactionId') transactionId: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.receiptService.prepareWhatsApp(p.businessId!, transactionId);
  }

  @Post(':transactionId/verify-pdf')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  async verifyPdf(
    @CurrentUser() user: CurrentPrincipal,
    @Param('transactionId') transactionId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    if (!file) throw ApiException.badRequest('PDF file is required.');
    return this.receiptService.verifyPdfBytes(transactionId, file.buffer, p.businessId!);
  }

  @Post(':transactionId/amendments')
  @HttpCode(HttpStatus.CREATED)
  async addAmendment(
    @CurrentUser() user: CurrentPrincipal,
    @Param('transactionId') transactionId: string,
    @Body() req: AmendmentRequest,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.receiptService.addAmendment(
      p.businessId!,
      p.userId,
      transactionId,
      req.reason,
      req.amendmentDetails,
      httpReq.ip || '',
    );
  }

  @Post(':transactionId/cancel')
  @HttpCode(HttpStatus.OK)
  async cancel(
    @CurrentUser() user: CurrentPrincipal,
    @Param('transactionId') transactionId: string,
    @Body() req: CancelRequest | undefined,
    @Req() httpReq: Request,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'bookings');
    return this.receiptService.cancelReceipt(
      p.businessId!,
      p.userId,
      transactionId,
      req?.reason,
      httpReq.ip || '',
    );
  }
}
