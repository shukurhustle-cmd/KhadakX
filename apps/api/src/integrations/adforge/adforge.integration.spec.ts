import { createHmac } from 'node:crypto';
import { AdforgeIntegrationService } from './adforge.integration.service';

const businessRecord = {
  id: 'business-001',
  name: 'Test Business',
  industry: 'restaurant',
  description: 'A test business',
  website: 'https://example.test',
  phone: '+910000000000',
  city: 'Hyderabad',
  country: 'India',
  entitlements: [
    { module: 'myarea', status: 'ACTIVE' },
    { module: 'adforge', status: 'ACTIVE' },
  ],
  blueprints: [{ version: 1, payload: { source: 'unit' } }],
};

describe('AdforgeIntegrationService.launchFromBusiness', () => {
  const secret = 'unit-test-secret';
  let posts: { url: string; headers: Record<string, string>; body: string }[];

  beforeEach(() => {
    posts = [];
    process.env.ADFORGE_WEBHOOK_URL = 'https://adforge.test/webhook';
    process.env.ADFORGE_WEBHOOK_SECRET = secret;
    jest.spyOn(global, 'fetch').mockImplementation((async (url: string, init?: RequestInit) => {
      posts.push({ url, headers: (init?.headers ?? {}) as Record<string, string>, body: String(init?.body) });
      return { ok: true, status: 202 } as Response;
    }) as unknown as typeof fetch);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete process.env.ADFORGE_WEBHOOK_URL;
    delete process.env.ADFORGE_WEBHOOK_SECRET;
  });

  const makeService = () =>
    new AdforgeIntegrationService({
      business: { findUnique: jest.fn().mockResolvedValue(businessRecord) },
    });

  it('delivers a signed campaign event built from the business record', async () => {
    const service = makeService();
    const result = await service.launchFromBusiness('business-001', 'launch');

    expect(result.delivery.delivered).toBe(true);
    expect(result.delivery.statusCode).toBe(202);
    expect(posts).toHaveLength(1);
    expect(result.event.payload.context).toMatchObject({ businessId: 'business-001' });
    expect(result.event.payload.blueprintVersion).toBe(1);

    const expectedSignature = `sha256=${createHmac('sha256', secret).update(posts[0].body).digest('hex')}`;
    expect(posts[0].headers['x-khadakx-signature']).toBe(expectedSignature);
    expect(JSON.parse(posts[0].body).eventId).toBe(result.event.eventId);
  });

  it('generates a deterministic eventId so the receiver can dedupe retries', async () => {
    const first = await makeService().launchFromBusiness('business-001', 'launch');
    const second = await makeService().launchFromBusiness('business-001', 'launch');

    expect(second.event.eventId).toBe(first.event.eventId);
  });

  it('short-circuits an identical recent launch without re-sending', async () => {
    const service = makeService();
    const first = await service.launchFromBusiness('business-001', 'launch');
    const second = await service.launchFromBusiness('business-001', 'launch');

    expect(posts).toHaveLength(1);
    expect(first.duplicated).toBe(false);
    expect(second.duplicated).toBe(true);
    expect(second.delivery.delivered).toBe(true);
  });

  it('rejects businesses without an active adforge entitlement', async () => {
    const service = new AdforgeIntegrationService({
      business: {
        findUnique: jest.fn().mockResolvedValue({
          ...businessRecord,
          entitlements: [{ module: 'adforge', status: 'SUSPENDED' }],
        }),
      },
    });

    await expect(service.launchFromBusiness('business-001', 'launch')).rejects.toThrow(
      /active adforge entitlement/,
    );
    expect(posts).toHaveLength(0);
  });

  it('rejects unknown businesses', async () => {
    const service = new AdforgeIntegrationService({
      business: { findUnique: jest.fn().mockResolvedValue(null) },
    });

    await expect(service.launchFromBusiness('missing', 'launch')).rejects.toThrow(/not found/);
  });
});
