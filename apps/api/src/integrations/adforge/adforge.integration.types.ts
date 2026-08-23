export type KhadakxVertical =
  | 'restaurant'
  | 'real_estate'
  | 'healthcare'
  | 'services'
  | 'other';

export interface AdforgeBusinessContext {
  businessId: string;
  vertical: KhadakxVertical;
  displayName: string;
  capabilities: string[];
  marketing: {
    description?: string;
    websiteUrl?: string;
    phone?: string;
    city?: string;
    country?: string;
  };
  source: 'khadakx';
}

export interface AdforgeEvent {
  eventId: string;
  eventType:
    | 'business.updated'
    | 'product.updated'
    | 'campaign.requested'
    | 'lead.created'
    | 'order.created'
    | 'order.updated'
    | 'review.created'
    | 'ride.created';
  businessId: string;
  occurredAt: string;
  payload: Record<string, unknown>;
}

export interface AdforgeBusinessEntitlement {
  module: string;
  status: string;
}

export interface AdforgeBusinessBlueprint {
  version: number;
  payload: Record<string, unknown>;
}

export interface AdforgeBusinessRecord {
  id: string;
  name: string;
  industry: string;
  description?: string | null;
  website?: string | null;
  phone?: string | null;
  city?: string | null;
  country?: string | null;
  entitlements: AdforgeBusinessEntitlement[];
  blueprints: AdforgeBusinessBlueprint[];
}

export interface AdforgePrismaClient {
  business: {
    findUnique(args: {
      where: { id: string };
      include?: { entitlements?: boolean; blueprints?: boolean };
    }): Promise<(AdforgeBusinessRecord & { blueprints: { version: number; payload: unknown }[] }) | null>;
  };
}

export interface AdforgeLaunchResult {
  event: AdforgeEvent;
  delivery: {
    delivered: boolean;
    configured: boolean;
    eventId: string;
    statusCode?: number;
    error?: string;
  };
  duplicated: boolean;
}
