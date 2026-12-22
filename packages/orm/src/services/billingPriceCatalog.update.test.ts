import type { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';

import { BillingPriceCatalogService } from './billingPriceCatalog.js';

function createMockDataSource(): DataSource {
  const dataSource: DataSource = Object.assign(Object.create(null), {
    query: vi.fn().mockResolvedValue([]),
  });
  return dataSource;
}

describe('BillingPriceCatalogService.updateProductMembershipSettings', () => {
  it('runs INSERT seed then UPDATE when changing trial seconds', async () => {
    const read = createMockDataSource();
    const readWrite = createMockDataSource();
    const service = new BillingPriceCatalogService({
      dataSourceRead: read,
      dataSourceReadWrite: readWrite,
    });

    await service.updateProductMembershipSettings({ freeTrialExpirationSeconds: 120 });

    const query = readWrite.query;
    if (!vi.isMockFunction(query)) {
      throw new Error('expected query mock');
    }
    const calls = query.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(calls.some((sql) => sql.includes('INSERT INTO product_membership_settings'))).toBe(true);
    expect(calls.some((sql) => sql.includes('UPDATE product_membership_settings'))).toBe(true);
    expect(calls.some((sql) => sql.includes('free_trial_expiration_seconds = $1'))).toBe(true);
  });

  it('runs UPDATE with the shared Add by RSS column', async () => {
    const read = createMockDataSource();
    const readWrite = createMockDataSource();
    const service = new BillingPriceCatalogService({
      dataSourceRead: read,
      dataSourceReadWrite: readWrite,
    });

    await service.updateProductMembershipSettings({ maxAddByRSSFeeds: 7 });

    const query = readWrite.query;
    if (!vi.isMockFunction(query)) {
      throw new Error('expected query mock');
    }
    const calls = query.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(calls.some((sql) => sql.includes('max_add_by_rss_feeds = $1'))).toBe(true);
  });
});
