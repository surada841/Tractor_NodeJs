import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { ApiException } from '../common/api.exception';
import { ReceiptService } from './receipt.service';

@ApiTags('Public Verification')
@Controller('api/public/verify')
export class PublicVerifyController {
  constructor(private readonly receiptService: ReceiptService) {}

  @Get(':transactionId')
  verify(@Param('transactionId') transactionId: string, @Query('token') token?: string) {
    return this.receiptService.verifyPublic(transactionId, token);
  }

  @Post(':transactionId/pdf')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  verifyPdf(@Param('transactionId') transactionId: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw ApiException.badRequest('PDF file is required.');
    return this.receiptService.verifyPdfBytes(transactionId, file.buffer, null);
  }
}
