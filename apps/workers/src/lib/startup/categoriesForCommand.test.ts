import { describe, expect, it } from 'vitest';

import {
  ACCOUNT_NOTIFICATION_WRITER_COMMANDS,
  CATEGORY_ADD_BY_RSS,
  CATEGORY_BASE,
  CATEGORY_BILLING,
  CATEGORY_CATALOG,
  CATEGORY_KEYVALDB,
  CATEGORY_MQ,
  CATEGORY_ORM,
  CATEGORY_PARSER,
  CATEGORY_PODCAST_INDEX,
  CATEGORY_WEB_NOTIFICATIONS,
  getCategoriesForCommand,
  usesKeyvaldbCache,
} from './categoriesForCommand.js';

function sortCategories(set: ReadonlySet<string>): string[] {
  return [...set].sort();
}

describe('getCategoriesForCommand', () => {
  it('maps scheduledJobsRunDue to full parser stack categories', () => {
    expect(sortCategories(getCategoriesForCommand('scheduledJobsRunDue'))).toEqual(
      sortCategories(
        new Set([
          CATEGORY_BASE,
          CATEGORY_ORM,
          CATEGORY_MQ,
          CATEGORY_PARSER,
          CATEGORY_PODCAST_INDEX,
          CATEGORY_WEB_NOTIFICATIONS,
          CATEGORY_KEYVALDB,
          CATEGORY_CATALOG,
        ])
      )
    );
  });

  it('maps ormArchivedSlimReport to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('ormArchivedSlimReport'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps ormVerifiedPublisherLinksBackfill to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('ormVerifiedPublisherLinksBackfill'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps billingReconcile to Base, ORM, and Billing', () => {
    expect(sortCategories(getCategoriesForCommand('billingReconcile'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM, CATEGORY_BILLING]))
    );
  });

  it('maps billingStrikeEnsureWebhook to Base, ORM, and Billing', () => {
    expect(sortCategories(getCategoriesForCommand('billingStrikeEnsureWebhook'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM, CATEGORY_BILLING]))
    );
  });

  it('maps v4CopyAccountLibrary to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('v4CopyAccountLibrary'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps v4ReplayLegacyRows to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('v4ReplayLegacyRows'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps v4SeedAccountIdentity to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('v4SeedAccountIdentity'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps v4SeedAccountCatalog to Base, ORM, and MQ', () => {
    expect(sortCategories(getCategoriesForCommand('v4SeedAccountCatalog'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM, CATEGORY_MQ]))
    );
  });

  it('maps v4ImportFlaggedFeeds to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('v4ImportFlaggedFeeds'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps v4WriteLegacyPodcastMap to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('v4WriteLegacyPodcastMap'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps v4RunFullRehearsal to Base, ORM, and MQ', () => {
    expect(sortCategories(getCategoriesForCommand('v4RunFullRehearsal'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM, CATEGORY_MQ]))
    );
  });

  it('maps billingImportLegacyMembershipExpiry to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('billingImportLegacyMembershipExpiry'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps billingProcessorProductAdd to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('billingProcessorProductAdd'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps billingCheckoutChannelEnable to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('billingCheckoutChannelEnable'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps notificationsPlatformPurge to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('notificationsPlatformPurge'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps notificationsTestPush to Base, ORM, and WebNotifications', () => {
    expect(sortCategories(getCategoriesForCommand('notificationsTestPush'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM, CATEGORY_WEB_NOTIFICATIONS]))
    );
  });

  it('maps accountContentLogPurge to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('accountContentLogPurge'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps accountSessionPurge to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('accountSessionPurge'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps statsEventPartitionsMaintain to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('statsEventPartitionsMaintain'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps statsPopularityRefresh to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('statsPopularityRefresh'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps alphaSimUsersSeed to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('alphaSimUsersSeed'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps statsRecommendationsRefresh to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('statsRecommendationsRefresh'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps archiveAll to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('archiveAll'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps directoryFilterReconcile to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('directoryFilterReconcile'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps devStatsSeedSimulatedPopularity to Base and ORM', () => {
    expect(sortCategories(getCategoriesForCommand('devStatsSeedSimulatedPopularity'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_ORM]))
    );
  });

  it('maps devSeedLocalUserContent to the parser stack', () => {
    expect(sortCategories(getCategoriesForCommand('devSeedLocalUserContent'))).toEqual(
      sortCategories(
        new Set([
          CATEGORY_BASE,
          CATEGORY_ORM,
          CATEGORY_MQ,
          CATEGORY_PARSER,
          CATEGORY_PODCAST_INDEX,
          CATEGORY_WEB_NOTIFICATIONS,
          CATEGORY_KEYVALDB,
          CATEGORY_CATALOG,
        ])
      )
    );
  });

  it('maps podcastIndexDeadFeedsFlagAndMerge to Base, ORM, and Podcast Index', () => {
    expect(sortCategories(getCategoriesForCommand('podcastIndexDeadFeedsFlagAndMerge'))).toEqual(
      sortCategories(
        new Set([CATEGORY_BASE, CATEGORY_ORM, CATEGORY_PODCAST_INDEX, CATEGORY_CATALOG])
      )
    );
  });

  it('maps mqRSSRunParser to full parser stack categories', () => {
    expect(sortCategories(getCategoriesForCommand('mqRSSRunParser'))).toEqual(
      sortCategories(
        new Set([
          CATEGORY_BASE,
          CATEGORY_ORM,
          CATEGORY_MQ,
          CATEGORY_PARSER,
          CATEGORY_PODCAST_INDEX,
          CATEGORY_WEB_NOTIFICATIONS,
          CATEGORY_KEYVALDB,
          CATEGORY_CATALOG,
        ])
      )
    );
  });

  it('maps mqAddByRSSRunParser to the parser stack plus Add by RSS', () => {
    expect(sortCategories(getCategoriesForCommand('mqAddByRSSRunParser'))).toEqual(
      sortCategories(
        new Set([
          CATEGORY_BASE,
          CATEGORY_ORM,
          CATEGORY_MQ,
          CATEGORY_PARSER,
          CATEGORY_KEYVALDB,
          CATEGORY_PODCAST_INDEX,
          CATEGORY_ADD_BY_RSS,
          CATEGORY_CATALOG,
        ])
      )
    );
  });

  it('maps devParserRSSParsePodcasting20Feeds to full parser stack categories', () => {
    expect(sortCategories(getCategoriesForCommand('devParserRSSParsePodcasting20Feeds'))).toEqual(
      sortCategories(
        new Set([
          CATEGORY_BASE,
          CATEGORY_ORM,
          CATEGORY_MQ,
          CATEGORY_PARSER,
          CATEGORY_PODCAST_INDEX,
          CATEGORY_WEB_NOTIFICATIONS,
          CATEGORY_KEYVALDB,
          CATEGORY_CATALOG,
        ])
      )
    );
  });

  it('maps devParserRSSParseMusicMediumFeeds to full parser stack categories', () => {
    expect(sortCategories(getCategoriesForCommand('devParserRSSParseMusicMediumFeeds'))).toEqual(
      sortCategories(
        new Set([
          CATEGORY_BASE,
          CATEGORY_ORM,
          CATEGORY_MQ,
          CATEGORY_PARSER,
          CATEGORY_PODCAST_INDEX,
          CATEGORY_WEB_NOTIFICATIONS,
          CATEGORY_KEYVALDB,
          CATEGORY_CATALOG,
        ])
      )
    );
  });

  it('maps devParserRSSParseArtistPublisherFeeds to full parser stack categories', () => {
    expect(
      sortCategories(getCategoriesForCommand('devParserRSSParseArtistPublisherFeeds'))
    ).toEqual(
      sortCategories(
        new Set([
          CATEGORY_BASE,
          CATEGORY_ORM,
          CATEGORY_MQ,
          CATEGORY_PARSER,
          CATEGORY_PODCAST_INDEX,
          CATEGORY_WEB_NOTIFICATIONS,
          CATEGORY_KEYVALDB,
          CATEGORY_CATALOG,
        ])
      )
    );
  });

  it('maps devDiscoverArtistPublisherFeeds to Base and PodcastIndex', () => {
    expect(sortCategories(getCategoriesForCommand('devDiscoverArtistPublisherFeeds'))).toEqual(
      sortCategories(new Set([CATEGORY_BASE, CATEGORY_PODCAST_INDEX, CATEGORY_CATALOG]))
    );
  });

  it('adds Catalog to commands that parse feeds or read Podcast Index', () => {
    const readsCatalog = [
      'mqRSSRunParser',
      'mqAddByRSSRunParser',
      'mqRSSAddTrendingPodcastsFromPodcastIndex',
      'mqRSSAddCatalogAllowlist',
      'podcastIndexDeadFeedsFlagAndMerge',
      'mqOpmlImportRun',
    ];
    for (const commandName of readsCatalog) {
      expect({
        commandName,
        hasCatalog: getCategoriesForCommand(commandName).has(CATEGORY_CATALOG),
      }).toEqual({
        commandName,
        hasCatalog: true,
      });
    }

    const skipsCatalog = [
      'accountSessionPurge',
      'mqRSSAddAll',
      'mqRSSRunDlqConsumer',
      'imageShrinkRunConsumer',
    ];
    for (const commandName of skipsCatalog) {
      expect({
        commandName,
        hasCatalog: getCategoriesForCommand(commandName).has(CATEGORY_CATALOG),
      }).toEqual({
        commandName,
        hasCatalog: false,
      });
    }

    expect(sortCategories(getCategoriesForCommand('mqRSSAddCatalogAllowlist'))).toEqual(
      sortCategories(getCategoriesForCommand('mqRSSAddTrendingPodcastsFromPodcastIndex'))
    );
  });

  it('maps every notification-writing command to ORM and KeyValDB', () => {
    for (const commandName of ACCOUNT_NOTIFICATION_WRITER_COMMANDS) {
      const categories = getCategoriesForCommand(commandName);
      expect({
        commandName,
        hasOrm: categories.has(CATEGORY_ORM),
        hasKeyValDb: categories.has(CATEGORY_KEYVALDB),
      }).toEqual({
        commandName,
        hasOrm: true,
        hasKeyValDb: true,
      });
    }
  });

  it('keeps KeyValDB off queue-only full stack commands', () => {
    expect(getCategoriesForCommand('mqRSSRunLiveItemListener').has(CATEGORY_KEYVALDB)).toBe(false);
    expect(
      getCategoriesForCommand('mqRSSAddRecentlyUpdatedFeedsFromPodcastIndex').has(CATEGORY_KEYVALDB)
    ).toBe(false);
  });

  it('requires a reachable KeyValDB cache only for the cache commands', () => {
    expect(usesKeyvaldbCache('mqAddByRSSRunParser')).toBe(true);
    expect(usesKeyvaldbCache('mqOpmlImportRun')).toBe(true);
    expect(usesKeyvaldbCache('mqRSSRunParser')).toBe(false);
  });
});
