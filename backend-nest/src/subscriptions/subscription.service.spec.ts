import { createHmac } from 'crypto';
import { ApiException } from '../common/api.exception';
import { PrismaService } from '../database/prisma.service';
import { SubscriptionService } from './subscription.service';

describe('SubscriptionService Razorpay signatures', () => {
  const service = new SubscriptionService({} as PrismaService);
  const origKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const origWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  afterEach(() => {
    process.env.RAZORPAY_KEY_SECRET = origKeySecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = origWebhookSecret;
  });

  it('verifies valid Razorpay payment signature', () => {
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_123';
    const orderId = 'order_ABC';
    const paymentId = 'pay_XYZ';
    const sig = createHmac('sha256', 'rzp_test_secret_123').update(`${orderId}|${paymentId}`).digest('hex');

    expect(() => service.verifyRazorpaySignature(orderId, paymentId, sig)).not.toThrow();
    expect(() => service.verifyRazorpaySignature(orderId, paymentId, 'bad_sig')).toThrow(ApiException);
  });

  it('verifies valid Razorpay webhook signature', () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_123';
    const body = '{"event":"payment.captured"}';
    const sig = createHmac('sha256', 'whsec_123').update(body).digest('hex');

    expect(() => service.verifyWebhookSignature(body, sig)).not.toThrow();
    expect(() => service.verifyWebhookSignature(body, 'invalid')).toThrow(ApiException);
  });
});
