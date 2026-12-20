import { afterEach, describe, expect, it } from 'vitest';

import { collectStatus } from './i18n-status.js';
import { createFixtureCatalog, type FixtureCatalog } from './test-fixtures.js';

describe('collectStatus', () => {
  let fixture: FixtureCatalog | undefined;

  afterEach(() => {
    fixture?.cleanup();
    fixture = undefined;
  });

  it('reports en-US as fully verified and counts sparse overrides for other locales', () => {
    fixture = createFixtureCatalog({
      consumerOverrides: {
        'el-GR': {
          media_player: {
            auto_queue: 'Αυτόματη ουρά',
          },
        },
      },
    });

    const report = collectStatus(fixture.packageRoot, true);
    const english = report.locales.find((row) => row.locale === 'en-US');
    const greek = report.locales.find((row) => row.locale === 'el-GR');
    const spanish = report.locales.find((row) => row.locale === 'es');

    expect(english).toEqual({
      locale: 'en-US',
      totalKeys: 6,
      humanVerified: 6,
      needsReview: 0,
      verifiedPercent: 100,
    });
    expect(greek?.humanVerified).toBe(1);
    expect(greek?.needsReview).toBe(5);
    expect(spanish?.humanVerified).toBe(0);
    expect(spanish?.needsReview).toBe(6);

    const greekConsumer = report.layers?.find(
      (row) => row.layer === 'consumer' && row.locale === 'el-GR'
    );
    expect(greekConsumer?.humanVerified).toBe(1);
    expect(greekConsumer?.totalKeys).toBe(2);
  });
});
