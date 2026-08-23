import { Injectable, Logger, Optional } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import {
  AdforgeBusinessContext,
  AdforgeBusinessRecord,
  AdforgeEvent,
  AdforgeLaunchResult,
  AdforgePrismaClient,
  KhadakxVertical,
} from './adforge.integration.types';

const LAUNCH_DEDUPE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class AdforgeIntegrationService {
  private readonly logger = new Logger(AdforgeIntegrationService.name);
  private readonly recentLaunches = new Map<string, { at: number; result: AdforgeLaunchResult }>();
  private readonly prisma: AdforgePrismaClient;

  constructor(@Optional() prisma?: AdforgePrismaClient) {
    this.prisma = prisma ?? (new PrismaClient() as unknown as AdforgePrismaClient);
  }

  getStatus() {
    return {
      status: process.env.ADFORGE_WEBHOOK_URL && process.env.ADFORGE_WEBHOOK_SECRET ? 'ready' : 'degraded',
      source: 'khadakx',
      target: 'adforge',
      contractVersion: '1.3',
      outboundEventsEnabled: Boolean(process.env.ADFORGE_WEBHOOK_URL && process.env.ADFORGE_WEBHOOK_SECRET),
      contextSyncEnabled: true,
      delivery: process.env.ADFORGE_WEBHOOK_URL ? 'signed-webhook' : 'not-configured',
    };
  }

  buildBusinessContext(input: Omit<AdforgeBusinessContext, 'source'>): AdforgeBusinessContext {
    return { ...input, source: 'khadakx' };
  }

  validateEvent(event: AdforgeEvent) {
    return Boolean(event?.eventId && event?.eventType && event?.businessId && event?.occurredAt);
  }

  buildMarketingBrief(context: AdforgeBusinessContext, objective: string) {
    return {
      source: 'khadakx',
      businessId: context.businessId,
      vertical: context.vertical,
      businessName: context.displayName,
      objective,
      capabilities: context.capabilities,
      marketing: context.marketing,
    };
  }

  async launchFromBusiness(businessId: string, reason: string): Promise<AdforgeLaunchResult> {
    const dedupeKey = `${businessId}:${reason}`;
    const cached = this.recentLaunches.get(dedupeKey);
    if (cached && Date.now() - cached.at < LAUNCH_DEDUPE_TTL_MS) {
      return { ...cached.result, duplicated: true };
    }
    this.recentLaunches.forEach((entry, key) => {
      if (Date.now() - entry.at >= LAUNCH_DEDUPE_TTL_MS) this.recentLaunches.delete(key);
    });

    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: { entitlements: true, blueprints: true },
    });
    if (!business) {
      throw new Error(`Business ${businessId} not found`);
    }

    const entitlements = (business.entitlements ?? []) as AdforgeBusinessRecord['entitlements'];
    const blueprints = (business.blueprints ?? []).map((b) => ({ version: b.version, payload: b.payload as Record<string, unknown> })) as AdforgeBusinessRecord['blueprints'];

    const adforgeEntitlement = entitlements.find((e) => e.module === 'adforge');
    if (!adforgeEntitlement || adforgeEntitlement.status !== 'ACTIVE') {
      throw new Error(`Business ${businessId} does not have an active adforge entitlement`);
    }

    const blueprintVersion = blueprints.reduce(
      (max, blueprint) => (blueprint.version > max ? blueprint.version : max),
      0,
    );

    const context = this.buildBusinessContext({
      businessId: business.id,
      vertical: (Object.values(this.verticalMap()).includes(business.industry as KhadakxVertical)
        ? business.industry
        : 'other') as KhadakxVertical,
      displayName: business.name,
      capabilities: entitlements
        .filter((entitlement) => entitlement.status === 'ACTIVE')
        .map((entitlement) => entitlement.module),
      marketing: {
        description: business.description ?? undefined,
        websiteUrl: business.website ?? undefined,
        phone: business.phone ?? undefined,
        city: business.city ?? undefined,
        country: business.country ?? undefined,
      },
    });

    const event: AdforgeEvent = {
      eventId: `campaign-${business.id}-bp${blueprintVersion}`,
      eventType: 'campaign.requested',
      businessId: business.id,
      occurredAt: new Date().toISOString(),
      payload: {
        context,
        blueprintVersion,
        blueprintPayload: (business.blueprints ?? []).find((b) => b.version === blueprintVersion)?.payload ?? {},
        reason,
      },
    };

    const delivery = await this.deliverEvent(event);
    const result: AdforgeLaunchResult = { event, delivery, duplicated: false };
    this.recentLaunches.set(dedupeKey, { at: Date.now(), result });
    return result;
  }

  private verticalMap(): Record<string, KhadakxVertical> {
    return {
      restaurant: 'restaurant',
      real_estate: 'real_estate',
      healthcare: 'healthcare',
      services: 'services',
      other: 'other',
    };
  }

  async deliverEvent(event: AdforgeEvent) {
    if (!this.validateEvent(event)) {
      throw new Error('Invalid AdForge event envelope');
    }

    const url = process.env.ADFORGE_WEBHOOK_URL;
    const secret = process.env.ADFORGE_WEBHOOK_SECRET;
    if (!url || !secret) {
      return { delivered: false, configured: false, eventId: event.eventId };
    }

    const body = JSON.stringify(event);
    const signature = createHmac('sha256', secret).update(body).digest('hex');
    let lastError = 'unknown delivery error';

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-khadakx-signature': `sha256=${signature}`,
            'x-khadakx-event-id': event.eventId,
            'x-khadakx-contract-version': '1.3',
          },
          body,
          signal: controller.signal,
        });

        if (response.ok) {
          return { delivered: true, configured: true, eventId: event.eventId, statusCode: response.status };
        }

        lastError = `AdForge returned HTTP ${response.status}`;
        if (response.status < 500 && response.status !== 429) break;
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'delivery request failed';
      } finally {
        clearTimeout(timeout);
      }

      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
    }

    this.logger.error(`AdForge delivery failed for ${event.eventId}: ${lastError}`);
    return { delivered: false, configured: true, eventId: event.eventId, error: lastError };
  }
}
