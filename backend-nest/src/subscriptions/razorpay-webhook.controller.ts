import { Controller, Headers, HttpCode, HttpStatus, Logger, Post, RawBodyRequest, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SubscriptionService } from './subscription.service';

@ApiTags('Webhooks')
@Controller('api/webhooks/razorpay')
export class RazorpayWebhookController {
  private readonly logger = new Logger(RazorpayWebhookController.name);

  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature?: string,
  ) {
    const rawPayload = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? {});
    this.subscriptionService.verifyWebhookSignature(rawPayload, signature);
    this.logger.log(`Verified Razorpay webhook event received (bytes=${rawPayload.length}).`);
    return { status: 'ok' };
  }
}
