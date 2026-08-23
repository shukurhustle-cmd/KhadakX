import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  get configured(): boolean {
    return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
  }

  get businessNumber(): string | null {
    return process.env.WHATSAPP_BUSINESS_NUMBER ?? null;
  }

  async sendMessage(to: string, text: string): Promise<{ sent: boolean; error?: string }> {
    if (!this.configured) {
      return { sent: false, error: 'WhatsApp Cloud API is not configured' };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(
        `https://graph.facebook.com/v18.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to,
            type: 'text',
            text: { body: text },
          }),
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        const detail = await response.text();
        this.logger.error(`WhatsApp send failed (${response.status}): ${detail}`);
        return { sent: false, error: `Graph API returned HTTP ${response.status}` };
      }
      return { sent: true };
    } catch (error) {
      return { sent: false, error: error instanceof Error ? error.message : 'send failed' };
    } finally {
      clearTimeout(timeout);
    }
  }
}
