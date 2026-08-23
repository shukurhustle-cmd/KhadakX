import { Controller, Post, Body, Get, Query, ForbiddenException } from '@nestjs/common';
import { WhatsAppService } from './whatsapp.service';

interface WhatsAppMessage {
  from?: string;
  text?: { body?: string };
  type?: string;
}

@Controller('whatsapp')
export class WhatsAppController {
  constructor(private readonly whatsappService: WhatsAppService) {}

  @Get()
  status() {
    return {
      configured: this.whatsappService.configured,
      businessNumber: this.whatsappService.businessNumber,
      webhookVerifyTokenSet: Boolean(process.env.WHATSAPP_VERIFY_TOKEN),
    };
  }

  @Get('webhook')
  verifyWebhook(@Query() query: Record<string, string>) {
    if (query['hub.verify_token'] && query['hub.verify_token'] === process.env.WHATSAPP_VERIFY_TOKEN) {
      return Number(query['hub.challenge']);
    }
    throw new ForbiddenException('Verification token mismatch');
  }

  @Post('webhook')
  async handleMessage(@Body() body: any) {
    const message: WhatsAppMessage | undefined = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];

    if (message?.from && message.text?.body) {
      const reply = `Thanks for your message! You said: "${message.text.body}". KhadakX will get back to you shortly.`;
      await this.whatsappService.sendMessage(message.from, reply);
    }

    return { status: 'ok' };
  }
}
