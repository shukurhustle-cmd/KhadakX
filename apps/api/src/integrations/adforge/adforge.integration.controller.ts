import { Body, Controller, Get, Post } from '@nestjs/common';
import { AdforgeIntegrationService } from './adforge.integration.service';
import { AdforgeBusinessContext, AdforgeEvent } from './adforge.integration.types';

@Controller('integrations/adforge')
export class AdforgeIntegrationController {
  constructor(private readonly service: AdforgeIntegrationService) {}

  @Get('health')
  health() {
    return this.service.getStatus();
  }

  @Post('context/validate')
  validateContext(@Body() context: Omit<AdforgeBusinessContext, 'source'>) {
    const normalized = this.service.buildBusinessContext(context);
    return { valid: Boolean(normalized.businessId && normalized.displayName), context: normalized };
  }

  @Post('marketing/brief')
  marketingBrief(@Body() body: { context: AdforgeBusinessContext; objective: string }) {
    const brief = this.service.buildMarketingBrief(body.context, body.objective);
    return { valid: Boolean(brief.businessId && brief.businessName && brief.objective), brief };
  }

  @Post('events/validate')
  validateEvent(@Body() event: AdforgeEvent) {
    return { valid: this.service.validateEvent(event), event };
  }

  @Post('campaigns/launch')
  async launchCampaign(@Body() body: { businessId: string; reason?: string }) {
    const result = await this.service.launchFromBusiness(body.businessId, body.reason ?? 'manual launch');
    return {
      eventId: result.event.eventId,
      delivered: result.delivery.delivered,
      duplicated: result.duplicated,
      delivery: result.delivery,
    };
  }
}
