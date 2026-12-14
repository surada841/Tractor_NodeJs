import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { loadAppConfig } from '../config/app.config';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class VaartixOtpService {
  private readonly logger = new Logger(VaartixOtpService.name);

  constructor(private readonly prisma: PrismaService) {}

  async sendOtp(recipientEmail: string, otpCode: string, purpose: string): Promise<void> {
    const cfg = loadAppConfig().vaartix;
    if (!cfg.apiKey || cfg.apiKey.trim() === '') {
      this.logger.log(
        `[VAARTIX-DEV] OTP email skipped (no API key). purpose=${purpose} recipient=${recipientEmail} otp=${otpCode}`,
      );
      return;
    }

    const from = await this.resolveFromEmail(cfg.fromEmail);
    const subject = 'Tractor Expo — Your Verification OTP';
    const text = `Your OTP for ${purpose} is ${otpCode}. It expires in 10 minutes.`;
    const html =
      `<div style="font-family:sans-serif;line-height:1.5;color:#0f172a;">` +
      `<h2 style="margin:0 0 8px;">Tractor Expo Verification</h2>` +
      `<p>Your 6-digit OTP for <strong>${purpose}</strong> is:</p>` +
      `<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:12px 0;color:#d97706;">${otpCode}</p>` +
      `<p style="font-size:13px;color:#475569;">This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>` +
      `</div>`;

    try {
      await axios.post(
        cfg.apiUrl,
        {
          from,
          to: recipientEmail,
          subject,
          html,
          text,
        },
        {
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 15_000,
        },
      );
      this.logger.log(
        `Vaartix OTP email sent successfully. purpose=${purpose} recipient=${recipientEmail} from=${from}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Failed to send Vaartix OTP email. purpose=${purpose} recipient=${recipientEmail} from=${from} error=${msg}`,
      );
      throw err;
    }
  }

  private async resolveFromEmail(defaultFrom: string): Promise<string> {
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    const configured = ps?.vaartixSenderEmail?.trim();
    if (configured) {
      return configured.includes('<') ? configured : `Tractor Expo <${configured}>`;
    }
    return defaultFrom;
  }
}
