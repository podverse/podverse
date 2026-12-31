#!/usr/bin/env node
/**
 * Seed podverse_app_test with minimal deterministic E2E data for web tests.
 * Run via: make e2e_seed_web (after make test_deps)
 *
 * DB defaults: localhost:5432, user podverse_app_read_write, password test.
 *
 * Schema: account (id SERIAL, id_text, verified, sharable_status_id)
 *         account_credentials (id SERIAL, account_id FK, email, password)
 *
 * Also seeds a second account with account_set_password for `/set-password` Playwright tests.
 * Token must match apps/web/e2e/helpers/setPasswordInvite.ts (E2E_SET_PASSWORD_INVITE_TOKEN).
 */

import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import bcrypt from 'bcrypt';
import { Redis } from 'ioredis';
import pg from 'pg';

import {
  E2E_FIXTURE_CHANNEL_IMAGE_URL,
  E2E_FIXTURE_ITEM_IMAGE_URL,
} from './embed-fixture-constants.mjs';
import { seedDescriptionForStorage } from './seed-description.mjs';
import { seedEmbedFixtures, syncE2eFixtureImageUrls } from './seed-embed-fixtures.mjs';

const SANDBOX = process.env.ORG_SANDBOX_CONTAINER === '1';
const DB_HOST =
  process.env.TEST_DB_HOST ?? process.env.DB_HOST ?? (SANDBOX ? 'podverse_local_db' : 'localhost');
const DB_PORT = Number(process.env.TEST_DB_PORT ?? process.env.DB_PORT ?? '5432');
const DB_USER = process.env.SEED_DB_USER ?? 'podverse_app_read_write';
const DB_PASSWORD =
  process.env.SEED_DB_PASSWORD ?? process.env.TEST_DB_APP_READ_WRITE_PASSWORD ?? 'test';
const DB_NAME = process.env.TEST_DB_NAME ?? process.env.DB_APP_NAME ?? 'podverse_app_test';
const KEYVALDB_HOST =
  process.env.TEST_KEYVALDB_HOST ??
  process.env.KEYVALDB_HOST ??
  (SANDBOX ? 'podverse_local_keyvaldb' : '127.0.0.1');
const KEYVALDB_PORT = Number(process.env.TEST_KEYVALDB_PORT ?? process.env.KEYVALDB_PORT ?? '6379');
const KEYVALDB_DB = Number(process.env.TEST_KEYVALDB_DB ?? process.env.KEYVALDB_DB ?? '1');
const KEYVALDB_PASSWORD =
  process.env.TEST_KEYVALDB_PASSWORD ?? process.env.KEYVALDB_PASSWORD ?? 'test';

const TEST_PASSWORD = 'Test!1Aa';

/** Sync with apps/web/e2e/helpers/legalConsent.ts */
const E2E_CONFIGURED_TERMS_VERSION = '2026-10-15';
const E2E_TASTE_PROFILE_AGREEMENT_VERSION = '2026-10-21';
/** Sync with apps/web/e2e/helpers/legalConsent.ts */
const E2E_TASTE_PROFILE_CONSENT_UNDECIDED_EMAIL = 'e2e-taste-consent-undecided@example.com';
/** Sync with apps/web/e2e/helpers/legalConsent.ts */
const E2E_TASTE_PROFILE_EMAIL = 'e2e-taste-profile@example.com';
/** Sync with apps/web/e2e/helpers/legalConsent.ts */
const E2E_TASTE_PROFILE_CONSENT_STALE_EMAIL = 'e2e-taste-consent-stale@example.com';
/** Older than E2E_TASTE_PROFILE_AGREEMENT_VERSION, so an acceptance on it is stale. */
const E2E_OUTDATED_TASTE_PROFILE_AGREEMENT_VERSION = '2026-01-01';
/** Sync with apps/web/e2e/helpers/legalConsent.ts */
const E2E_V4V_AGREE_STALE_YES_EMAIL = 'e2e-v4v-agree-stale-yes@example.com';
/** Sync with apps/web/e2e/helpers/legalConsent.ts */
const E2E_V4V_AGREE_STALE_NO_EMAIL = 'e2e-v4v-agree-stale-no@example.com';
/** Older than the website Value for Value agreement version (2026-12-14), so a Yes on it is stale. */
const E2E_OUTDATED_VALUE_FOR_VALUE_AGREEMENT_VERSION = '2026-01-01';
/** Sync with apps/web/e2e/helpers/legalConsent.ts */
const E2E_CONSENT_ORDER_EMAIL = 'e2e-consent-order@example.com';
/** Sync with apps/web/e2e/helpers/accountSessions.ts */
const E2E_SESSIONS_EMAIL = 'e2e-sessions@example.com';
/** Sync with apps/web/e2e/settings-developer.spec.ts */
const E2E_API_KEYS_EMAIL = 'e2e-api-keys@example.com';
const E2E_API_KEYS_EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';
const E2E_API_KEYS_NONE_EMAIL = 'e2e-api-keys-none@example.com';
/** Sync with apps/mobile/src/lib/e2e/e2eSeedConstants.ts (`E2E_PERF_EMAIL`). */
const E2E_PERF_EMAIL = 'e2e-perf@example.com';
/** Sync with apps/web/e2e/settings-account-change-password.spec.ts */
const E2E_CHANGE_PASSWORD_WEB_EMAIL = 'e2e-change-password-web@example.com';
/** `e2eChgPwWeb01` is 13 characters, inside nano_id_v2's 9–15 range. */
const E2E_CHANGE_PASSWORD_WEB_ID_TEXT = 'e2eChgPwWeb01';
/** Emails stay in sync with apps/mobile/e2e/auth-change-password.yaml. */
const E2E_CHANGE_PASSWORD_IOS_EMAIL = 'e2e-change-password-ios@example.com';
/** `e2eChgPwIos01` is 13 characters, inside nano_id_v2's 9–15 range. */
const E2E_CHANGE_PASSWORD_IOS_ID_TEXT = 'e2eChgPwIos01';
/** Emails stay in sync with apps/mobile/e2e/auth-change-password.yaml. */
const E2E_CHANGE_PASSWORD_ANDROID_EMAIL = 'e2e-change-password-android@example.com';
/** `e2eChgPwAnd01` is 13 characters, inside nano_id_v2's 9–15 range. */
const E2E_CHANGE_PASSWORD_ANDROID_ID_TEXT = 'e2eChgPwAnd01';
/** `e2ePerfUser01` is 13 characters, inside nano_id_v2's 9–15 range. */
const E2E_PERF_ACCOUNT_ID_TEXT = 'e2ePerfUser01';
const E2E_PERF_FEED_URL_PREFIX = 'https://e2e-perf.example/';
const E2E_PERF_CHANNEL_COUNT = 100;
const E2E_PERF_ITEM_COUNT = 300;
const E2E_PERF_PODCAST_CHANNEL_COUNT = 40;
const E2E_OUTDATED_TERMS_VERSION = '2025-01-01';
const E2E_STALE_TERMS_EMAIL = 'e2e-stale-terms@example.com';

/** Sync with apps/web/e2e/helpers/setPasswordInvite.ts */
const E2E_SET_PASSWORD_INVITE_TOKEN = '11111111-1111-4111-8111-111111111111';

/** Sync with apps/web/e2e/helpers/seedConstants.ts (SEO profile specs). */
const E2E_SEO_PUBLIC_PROFILE_ID_TEXT = 'e2eSeoPublic01';

/** Deterministic podcast_index_id + channel id_text for apps/web/e2e/header-image-livestream.spec.ts */
const E2E_LIVESTREAM_FEED_PI_ID = 876543210;
const E2E_LIVESTREAM_CHANNEL_ID_TEXT = 'v5fCrIj9Io';
const E2E_LIVESTREAM_ITEM_ID_TEXT = 'e2eLiveStrm01';
/** `e2eBstCh00001` is 13 characters, inside nano_id_v2 (9–15). */
const E2E_BOOST_CHANNEL_ID_TEXT = 'e2eBstCh00001';
/**
 * Management merge-review fixtures own 876543240–243. Reusing one deletes this show when that
 * seed runs after the web seed, so this feed takes the next free id.
 */
const E2E_BOOST_FEED_PI_ID = 876543244;
const E2E_BOOST_SENDER_GUID = '11111111-1111-4111-8111-111111111111';
/** Lightning node recipients and no MetaBoost tag. `e2eBstNd00001` is 13 characters. */
const E2E_BOOST_NODE_CHANNEL_ID_TEXT = 'e2eBstNd00001';
/** PayPal recipient and no MetaBoost tag. `e2eBstPp00001` is 13 characters. */
const E2E_BOOST_PAYPAL_CHANNEL_ID_TEXT = 'e2eBstPp00001';
/**
 * Management merge-review fixtures own 876543240–243, and the MetaBoost boost channel
 * uses 876543244. These feeds take the next free podcast index ids.
 */
const E2E_BOOST_NODE_FEED_PI_ID = 876543245;
const E2E_BOOST_PAYPAL_FEED_PI_ID = 876543246;
const E2E_BOOST_NODE_FEED_URL = 'https://e2e-seed-boost-node.example/podcast.xml';
const E2E_BOOST_PAYPAL_FEED_URL = 'https://e2e-seed-boost-paypal.example/podcast.xml';
const E2E_BOOST_EPISODE_CHANNEL_ID_TEXT = 'e2eBoostCh01';
const E2E_BOOST_EPISODE_CHANNEL_TITLE = 'E2E Boost Podcast';
const E2E_BOOST_EPISODE_ITEM_ID_TEXT = 'e2eBoostEp01';
const E2E_BOOST_EPISODE_ITEM_TITLE = 'E2E Boost Episode';
const E2E_BOOST_EPISODE_FEED_URL = 'https://e2e-seed-boost-episode.example/podcast.xml';
// 876543244–246 belong to the other boost fixtures.
const E2E_BOOST_EPISODE_FEED_PI_ID = 876543247;
// channel.podcast_guid is unique. 555555555501 is the music album fixture.
const E2E_BOOST_EPISODE_PODCAST_GUID = '11111111-2222-4333-8444-555555555506';
const E2E_BOOST_EPISODE_METABOOST_NODE = 'https://example.com/v1/s/mbrss-v1/boost/e2e/';
const E2E_BOOST_EPISODE_CLIP_ID_TEXT = 'e2eBoostClip01';
const E2E_BOOST_EPISODE_CLIP_TITLE = 'E2E Boost Clip';
const E2E_BOOST_NODE_RECIPIENT_ADDRESS =
  '03e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2';
const E2E_BOOST_NODE_RECIPIENT_ADDRESS_B =
  '02e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2';
const E2E_PODCAST_FEED_PI_ID = 876543211;
const E2E_MERGED_OLD_FEED_PI_ID = 876543230;
const E2E_MERGED_SURVIVOR_FEED_PI_ID = 876543231;
const E2E_MERGED_OLD_CHANNEL_ID_TEXT = 'e2eMrgOldCh01';
const E2E_MERGED_SURVIVOR_CHANNEL_ID_TEXT = 'e2eMrgSurCh01';
const E2E_MERGED_OLD_ITEM_ID_TEXT = 'e2eMrgOldIt01';
const E2E_MERGED_SURVIVOR_ITEM_ID_TEXT = 'e2eMrgSurIt01';
const E2E_MERGED_UNMATCHED_ITEM_ID_TEXT = 'e2eMrgUnmIt01';
const E2E_REMOVED_CLIP_ID_TEXT = 'e2eRemClip01';
const E2E_REMOVED_CLIP_TITLE = 'E2E Removed Clip';
const E2E_REMOVED_EPISODE_TITLE = 'E2E Removed Episode';
const E2E_REMOVED_SHOW_TITLE = 'E2E Removed Show';
const E2E_REMOVED_PLAYLIST_ID_TEXT = 'e2eRemPlay01';
const E2E_REMOVED_PLAYLIST_TITLE = 'E2E Removed Playlist';
const E2E_ARCHIVED_SHOW_ID_TEXT = 'e2eArchShow01';
const E2E_ARCHIVED_SHOW_TITLE = 'E2E Archived Show';
// 876543240–243 belong to the management merge-review fixtures. Reusing one deletes this show
// when that seed runs after the web seed.
const E2E_ARCHIVED_SHOW_FEED_PI_ID = 876543233;
const E2E_ARCHIVED_SHOW_FEED_URL = 'https://e2e-seed-archived-show.example/podcast.xml';
const E2E_REMOVED_SOURCE_AT = '2020-01-15T00:00:00.000Z';
const E2E_PODCAST_FEED_URL = 'https://e2e-seed-podcast.example/podcast.xml';
/** Podcast Index id must stay unique. 876543232 is the directory-match fixture. */
const E2E_DIRECTORY_MATCH_FEED_PI_ID = 876543232;
const E2E_DIRECTORY_MATCH_CHANNEL_ID_TEXT = 'e2eDirMtchCh01';
const E2E_DIRECTORY_MATCH_FEED_URL = 'http://localhost:2111/feeds/directory-match-podcast.rss';
const E2E_DIRECTORY_MATCH_ITEM_1_ID_TEXT = 'e2eDirMtchIt01';
const E2E_DIRECTORY_MATCH_ITEM_2_ID_TEXT = 'e2eDirMtchIt02';
const E2E_DIRECTORY_MATCH_ITEM_1_GUID = 'e2e-directory-match-episode-1';
const E2E_DIRECTORY_MATCH_ITEM_2_GUID = 'e2e-directory-match-episode-2';
const E2E_DIRECTORY_MATCH_ITEM_1_ENCLOSURE_URL =
  'http://localhost:2111/audio/directory-match-episode-1.mp3';
const E2E_DIRECTORY_MATCH_ITEM_2_ENCLOSURE_URL =
  'http://localhost:2111/audio/directory-match-episode-2.mp3';
// Podcasting 2.0 (Podcast Index 920666) for the mobile v4 download carryover flow. Ids match
// apps/mobile/src/migration/v4/e2eFixture.ts. Episodes are real items of the live feed; the
// test-assets copy is tools/test-assets/assets/e2e/v4-carryover/podcasting20.xml.
const E2E_PC20_FEED_PI_ID = 920666;
const E2E_PC20_FEED_URL = 'https://mp3s.nashownotes.com/pc20rss.xml';
const E2E_PC20_CHANNEL_ID_TEXT = 'e2ePc20Chan01';
const E2E_PC20_V4_PODCAST_ID = 'v4Pc20Pod01';
const E2E_PC20_V4_MAPPED_EPISODE_ID = 'v4Pc20Ep275';
const E2E_PC20_ITEMS = [
  {
    idText: 'e2ePc20Ep276',
    guid: 'PC20-276',
    title: 'Episode 276: "Jackleg leechers"',
    pubDate: '2026-10-23T19:17:46Z',
    durationSeconds: 5335,
    enclosureUrl: 'https://op3.dev/e/mp3s.nashownotes.com/PC20-276-2026-10-23-Final.mp3',
    enclosureLength: 64037934,
  },
  {
    idText: 'e2ePc20Ep275',
    guid: 'PC20-275',
    title: 'Episode 275: "Off The Rails"',
    pubDate: '2026-10-16T19:31:29Z',
    durationSeconds: 5995,
    enclosureUrl: 'https://op3.dev/e/mp3s.nashownotes.com/PC20-275-2026-10-16-Final.mp3',
    enclosureLength: 71957106,
  },
  {
    idText: 'e2ePc20Ep274',
    guid: 'PC20-274',
    title: 'Episode 274: "Vibe Cloning"',
    pubDate: '2026-10-09T19:37:54Z',
    durationSeconds: 6065,
    enclosureUrl: 'https://op3.dev/e/mp3s.nashownotes.com/PC20-274-2026-10-09-Final.mp3',
    enclosureLength: 72798142,
  },
];
const E2E_MUSIC_FEED_PI_ID = 876543212;
const E2E_MUSIC_FEED_URL = 'https://e2e-seed-music.example/album.xml';

// Mirror of apps/web/e2e/helpers/seedConstants.ts. When changing either side,
// update both in the same commit. These constants are shared by the seed INSERT blocks and the
// matching E2E helpers.
/* eslint-disable @typescript-eslint/no-unused-vars -- referenced by related E2E setup */
const E2E_PODCAST_CHANNEL_ID_TEXT = 'e2ePodChnl001';

const E2E_PODCAST_ITEM_RESUME_P_POS_ID_TEXT = 'e2ePodResume01';
const E2E_PODCAST_ITEM_RESUME_NEAR_END_ID_TEXT = 'e2ePodResume02';
const E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT = 'e2ePodResume03';
const E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT = 'e2ePodChap0001';
/**
 * Older than the episodes newest-first lists put in row 0. The marquee episodes are older than
 * this one. Its stored show notes are shortened (`is_truncated`).
 */
const E2E_PODCAST_ITEM_LONG_NOTES_ID_TEXT = 'e2ePodLongNt01';
const E2E_PODCAST_ITEM_LONG_NOTES_LINK_URL = 'https://example.com/e2e-long-show-notes';
const E2E_PODCAST_ITEM_LONG_NOTES_SOURCE_LENGTH = 18000;
const E2E_PODCAST_ITEM_LONG_NOTES_VALUE =
  '<h2>About This Episode</h2>' +
  '<p>This deterministic E2E episode carries long, richly formatted show notes. The feed ' +
  'published far more text than the Standard description tier keeps, so the stored notes were ' +
  'shortened and the app links to the full notes on the episode website instead of showing ' +
  'everything inline.</p>' +
  '<p>The second paragraph exists so the preview has to cut in the middle of running text at a ' +
  'word boundary. Every sentence here is synthetic and stable, which keeps screenshots and text ' +
  'assertions in the web and mobile suites deterministic across seeds.</p>' +
  '<ul>' +
  '<li><a href="https://example.com/e2e-long-show-notes/links/1">Episode Transcript</a></li>' +
  '<li><a href="https://example.com/e2e-long-show-notes/links/2">Guest Website</a></li>' +
  '<li><a href="https://example.com/e2e-long-show-notes/links/3">Referenced Article</a></li>' +
  '<li><a href="https://example.com/e2e-long-show-notes/links/4">Show Merchandise</a></li>' +
  '<li><a href="https://example.com/e2e-long-show-notes/links/5">Support the Show</a></li>' +
  '</ul>';
/** The first 400 plain characters of the value, cut back to a word boundary. */
const E2E_PODCAST_ITEM_LONG_NOTES_PREVIEW =
  'About This Episode This deterministic E2E episode carries long, richly formatted show notes. ' +
  'The feed published far more text than the Standard description tier keeps, so the stored ' +
  'notes were shortened and the app links to the full notes on the episode website instead of ' +
  'showing everything inline. The second paragraph exists so the preview has to cut in the ' +
  'middle of running text at a word';

const E2E_PODCAST_ITEM_MARQUEE_TITLE_ID_TEXT = 'e2ePodMarqTi01';
const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_ID_TEXT = 'e2ePodMarqCh01';
const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_ROW_ID_TEXT = 'e2eChapMarq01';
const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TWO_ROW_ID_TEXT = 'e2eChapMarq02';

/** 215 characters. Wider than the full-size player title at a 1200px window. */
const E2E_PODCAST_ITEM_MARQUEE_TITLE = 'E2E Marquee Overflow Title '.repeat(8).trim();

/** 207 characters. Wider than the player bar strip and the embed segment line at a 1200px window. */
const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TITLE = 'E2E Marquee Chapter Title '.repeat(8).trim();

/** 23 characters. Fits the player bar strip at a 1200px window. */
const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TWO_TITLE = 'E2E Marquee Chapter Two';

/** 27 characters. Fits the full-size player title and the player bar title at a 1200px window. */
const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_EPISODE_TITLE = 'E2E Marquee Chapter Episode';

const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_WEB_URL = 'https://example.com/e2e-marquee-chapter';

const E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TWO_WEB_URL = 'https://example.com/e2e-marquee-chapter-two';

const E2E_CLIP_ID_TEXT = 'e2eClip00000001';
/** Archived episode (`e2ePodArchEp01` = 14). Lists omit it; pages open it by id. */
const E2E_ARCHIVED_CLIP_EPISODE_ID_TEXT = 'e2ePodArchEp01';
const E2E_ARCHIVED_CLIP_EPISODE_TITLE = 'E2E Archived Clip Episode';
/** Public clip on that episode (`e2eArchClip01` = 13). */
const E2E_ARCHIVED_CLIP_ID_TEXT = 'e2eArchClip01';
const E2E_ARCHIVED_CLIP_TITLE = 'E2E Archived Clip';
const E2E_ARCHIVED_CLIP_PREVIEW = 'This archived episode keeps a short preview.';
const E2E_ARCHIVED_CLIP_LINK_URL = 'https://example.com/e2e-archived-clip-episode';
const E2E_ARCHIVED_CLIP_SOURCE_LENGTH = 9000;
const E2E_ARCHIVED_CLIP_DESCRIPTION_VALUE = E2E_ARCHIVED_CLIP_PREVIEW;
const E2E_SOUNDBITE_ID_TEXT = 'e2eSoundbite001';

const E2E_MUSIC_ALBUM_ID_TEXT = 'e2eMusicAlbm01';
/** Publisher-feed artist channel. Mobile `artist.yaml` deep-links here. */
const E2E_MUSIC_CHANNEL_ID_TEXT = 'e2eMusicChnl01';
const E2E_MUSIC_ARTIST_FEED_URL = 'https://e2e-seed-music.example/artist.xml';
const E2E_MUSIC_ARTIST_FEED_PI_ID = 876543218;
/** Directory publisher-music artist (`e2eArtPub01` = 11 chars). Do not reuse the music album fixture.
 * Podcast Index id must stay unique: live AV uses 876543219, and that seed deletes feeds by id.
 */
const E2E_DIRECTORY_ARTIST_ID_TEXT = 'e2eArtPub01';
const E2E_DIRECTORY_ARTIST_TITLE = 'E2E Directory Artist';
const E2E_DIRECTORY_ARTIST_FEED_URL = 'https://e2e-seed-directory-artist.example/artist.xml';
const E2E_DIRECTORY_ARTIST_FEED_PI_ID = 876543223;
const E2E_DIRECTORY_ARTIST_LAST_PUB_DATE_ISO = '2026-03-15T18:00:00.000Z';
const E2E_MUSIC_ALBUM_PODCAST_GUID = '11111111-2222-4333-8444-555555555501';
const E2E_MUSIC_ARTIST_PODCAST_GUID = '11111111-2222-4333-8444-555555555502';
/** Parsed album the E2E artist lists that does not name the artist back; hidden on the artist page. */
const E2E_MUSIC_ALBUM_UNCLAIMED_ID_TEXT = 'e2eMusicAlbm02'; // 14
const E2E_MUSIC_ALBUM_UNCLAIMED_TITLE = 'E2E Unclaimed Music Album';
const E2E_MUSIC_ALBUM_UNCLAIMED_PODCAST_GUID = '11111111-2222-4333-8444-555555555503';
const E2E_MUSIC_ALBUM_UNCLAIMED_FEED_URL = 'https://e2e-seed-music.example/album-unclaimed.xml';
const E2E_MUSIC_ALBUM_UNCLAIMED_FEED_PI_ID = 876543224;
/** Must match E2E_ARTIST_NOT_YET_ADDED_ALBUM_* in apps/api/src/lib/e2eArtistAlbumsFixture.ts. */
const E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_GUID = '11111111-2222-4333-8444-555555555504';
const E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_INDEX_ID = 2147483631;
const E2E_ARTIST_NOT_YET_ADDED_ALBUM_FEED_URL =
  'https://e2e-seed-music.example/album-not-yet-added.xml';
const E2E_ARTIST_NOT_YET_ADDED_ALBUM_TITLE = 'E2E Not Yet Added Album';
const E2E_ARTIST_NOT_YET_ADDED_ALBUM_IMAGE_URL =
  'http://localhost:2111/e2e/images/e2e-embed-channel-art-1400.png';
/** A reference Podcast Index does not know; hidden on the artist page. */
const E2E_ARTIST_UNKNOWN_ALBUM_PODCAST_GUID = '11111111-2222-4333-8444-555555555505';
// Remote stub list fixtures. Must match apps/web/e2e/helpers/seedConstants.ts.
const E2E_ARTIST_NOT_YET_ADDED_TRACK_GUID = 'e2e-nya-track-01';
const E2E_ARTIST_NOT_YET_ADDED_TRACK_TITLE = 'E2E Not Yet Added Track';
const E2E_ARTIST_NOT_YET_ADDED_TRACK_PROVIDER_ITEM_ID = '2147483632';
const E2E_UNKNOWN_TRACK_GUID = 'e2e-unknown-track-01';
const E2E_PODROLL_PODCAST_ID_TEXT = 'e2ePodroll0001'; // 14
const E2E_PODROLL_PODCAST_TITLE = 'E2E Podroll Podcast';
const E2E_PODROLL_PODCAST_GUID = '11111111-2222-4333-8444-555555555550';
const E2E_PODROLL_PODCAST_FEED_URL = 'https://e2e-seed-podcast.example/podroll.xml';
const E2E_PODROLL_PODCAST_FEED_PI_ID = 876543227;
const E2E_REMOTE_LIST_ID_TEXT = 'e2eRemoteList01'; // 15
const E2E_REMOTE_LIST_TITLE = 'E2E Remote List';
const E2E_REMOTE_LIST_PODCAST_GUID = '11111111-2222-4333-8444-555555555551';
const E2E_REMOTE_LIST_FEED_URL = 'https://e2e-seed-music.example/remote-list.xml';
const E2E_REMOTE_LIST_FEED_PI_ID = 876543228;
// Remote item stub podroll fixtures. Must match apps/web/e2e/helpers/seedConstants.ts.
const E2E_REMOTE_ITEM_CHANNEL_ID_TEXT = 'e2eRmtItmCh01'; // 13
const E2E_REMOTE_ITEM_CHANNEL_TITLE = 'E2E Remote Item Channel';
const E2E_REMOTE_ITEM_CHANNEL_FEED_PI_ID = 876543225;
const E2E_REMOTE_ITEM_CHANNEL_FEED_URL = 'https://e2e-seed-remote-items.example/podcast.xml';
const E2E_REMOTE_ITEM_ALBUM_ID_TEXT = 'e2eRmtItmAl01'; // 13
const E2E_REMOTE_ITEM_ALBUM_TITLE = 'E2E Remote Item Album';
const E2E_REMOTE_ITEM_ALBUM_FEED_PI_ID = 876543226;
const E2E_REMOTE_ITEM_ALBUM_FEED_URL = 'https://e2e-seed-remote-items.example/album.xml';
const E2E_PODROLL_STUB_PODCAST_INDEX_ID = 2147483630;
const E2E_PODROLL_STUB_FEED_GUID = '11111111-2222-4333-8444-555555555511';
const E2E_PODROLL_STUB_FEED_URL = 'https://e2e-seed-remote-items.example/podroll-stub.xml';
const E2E_PODROLL_STUB_TITLE = 'E2E Podroll Stub Show';
const E2E_PODROLL_STUB_ITEM_GUID = 'e2e-podroll-stub-item';
const E2E_PODROLL_STUB_ITEM_TITLE = 'E2E Podroll Stub Episode';
const E2E_PODROLL_UNKNOWN_TITLE = 'E2E Podroll Unknown Show';
const E2E_PODROLL_UNKNOWN_FEED_GUID = '11111111-2222-4333-8444-555555555513';
const E2E_CHANNEL_REMOTE_STUB_PODCAST_INDEX_ID = 2147483629;
const E2E_CHANNEL_REMOTE_STUB_FEED_GUID = '11111111-2222-4333-8444-555555555512';
const E2E_CHANNEL_REMOTE_STUB_FEED_URL = 'https://e2e-seed-remote-items.example/remote-stub.xml';
const E2E_CHANNEL_REMOTE_STUB_TITLE = 'E2E Remote Stub Show';
const E2E_CHANNEL_REMOTE_STUB_AUTHOR = 'E2E Remote Stub Author';
const E2E_CHANNEL_REMOTE_STUB_ITEM_GUID = 'e2e-remote-stub-item';
const E2E_CHANNEL_REMOTE_STUB_ITEM_TITLE = 'E2E Remote Stub Episode';
const E2E_CHANNEL_REMOTE_UNKNOWN_TITLE = 'E2E Remote Unknown Show';
const E2E_CHANNEL_REMOTE_UNKNOWN_FEED_GUID = '11111111-2222-4333-8444-555555555514';
const E2E_REMOTE_ITEM_STUB_IMAGE_URL =
  'http://localhost:2111/e2e/images/e2e-embed-channel-art-1400.png';
const E2E_REMOTE_ITEM_STUB_PUB_DATE = '2026-03-01T12:00:00.000Z';
const E2E_REMOTE_ITEM_STUB_DURATION_SECONDS = 3723;
const E2E_MUSIC_TRACK_ONE_ID_TEXT = 'e2eMusicTrk001';
const E2E_MUSIC_TRACK_TWO_ID_TEXT = 'e2eMusicTrk002';
const E2E_MUSIC_QUEUE_ID_TEXT = 'e2eMusicQueue01';
const E2E_PODCAST_QUEUE_ID_TEXT = 'e2ePodQueue01';

const E2E_ADD_BY_RSS_FEED_URL = 'https://e2e-seed-addbyrss.example/podcast.xml';
const E2E_ADD_BY_RSS_CHANNEL_ID_TEXT = 'e2eAbRsChnl0001';
const E2E_ADD_BY_RSS_CHANNEL_TITLE = 'E2E Add-by-RSS Channel';
const E2E_ADD_BY_RSS_CHANNEL_IMAGE_URL = 'https://e2e-seed-addbyrss.example/channel-art.png';
const E2E_ADD_BY_RSS_ITEM_IMAGE_URL = 'https://e2e-seed-addbyrss.example/item-art.png';
const E2E_ADD_BY_RSS_PUB_DATE_ISO = '2025-01-01T00:00:00.000Z';
const E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_ID_TEXT = 'e2eAbRsResW01';
const E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_GUID =
  'https://e2e-seed-addbyrss.example/item-guid/with-position';
const E2E_ADD_BY_RSS_RESOURCE_FRESH_ID_TEXT = 'e2eAbRsResF01';
const E2E_ADD_BY_RSS_RESOURCE_FRESH_GUID = 'https://e2e-seed-addbyrss.example/item-guid/fresh';
// Canonical test-assets feed URL. The with-position queue row carries it as `feed_url`; the
// fresh row carries none, so both hash forms stay covered.
const E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL = 'http://localhost:2111/feeds/feed-podcast-1.rss';
const E2E_ADD_BY_RSS_TEST_ASSETS_FEED_TITLE =
  'Vitium amitto volup traho praesentium tantillus totam balbus balbus paulatim.';
/** Committed deterministic E2E channel art (generated media-pool images are not in CI). */
const E2E_ADD_BY_RSS_TEST_ASSETS_FEED_IMAGE_URL =
  'http://localhost:2111/e2e/images/e2e-embed-channel-art-1400.png';

// Deterministic playback positions in seconds (match the committed fixtures).
const E2E_PODCAST_ITEM_RESUME_P_POS_SECONDS = 5;
const E2E_PODCAST_ITEM_RESUME_DURATION_SECONDS = 60;
const E2E_PODCAST_ITEM_RESUME_NEAR_END_P_SECONDS = 57;

const E2E_CLIP_START_SECONDS = 5;
const E2E_CLIP_END_SECONDS = 12;
const E2E_ARCHIVED_CLIP_START_SECONDS = 30;
const E2E_ARCHIVED_CLIP_END_SECONDS = 60;
const E2E_SOUNDBITE_START_SECONDS = 14;
const E2E_SOUNDBITE_DURATION_SECONDS = 6;

// Intro and Topic A span the whole 60s enclosure, the way a chaptered episode does in the wild, so
// any position on a scrubber names a chapter. The one-second gap between them is deliberate: it
// covers the case where a position falls outside every chapter range. Extra filler chapters after
// 60s make the mobile full-player Chapters pane tall enough to collapse.
const E2E_CHAPTER_ONE_START_SECONDS = 1;
const E2E_CHAPTER_ONE_END_SECONDS = 20;
const E2E_CHAPTER_TWO_START_SECONDS = 21;
const E2E_CHAPTER_TWO_END_SECONDS = 60;
const E2E_CHAPTER_ONE_WEB_URL = 'https://example.com/e2e-chapter-intro';
const E2E_CHAPTER_TWO_WEB_URL = 'https://example.com/e2e-chapter-topic-a';

// Lightning value block on the podcast fixtures, so value-for-value surfaces have something to
// offer. The address is a syntactically valid 33-byte compressed pubkey that belongs to no node:
// nothing in the suite sends a payment, and a fixture must never point at a real destination.
const E2E_ITEM_VALUE_SUGGESTED_BTC = 0.00000005;
const E2E_ITEM_VALUE_RECIPIENT_ADDRESS =
  '020000000000000000000000000000000000000000000000000000000000000e2e';

const E2E_MUSIC_TRACK_ONE_P_SECONDS = 7;
const E2E_MUSIC_TRACK_DURATION_SECONDS = 120;

const E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_SECONDS = 25;
const E2E_ADD_BY_RSS_ITEM_DURATION_SECONDS = 60;

// Asset-server enclosure URLs. Auto-started on port 2111.
const E2E_ASSET_BASE_URL = 'http://localhost:2111/e2e/audio';
const E2E_PODCAST_SHORT_ENCLOSURE_URL = `${E2E_ASSET_BASE_URL}/e2e-podcast-short-60s-440hz.mp3`;
const E2E_PODCAST_RESUME_ENCLOSURE_URL = `${E2E_ASSET_BASE_URL}/e2e-podcast-resume-60s-440hz.mp3`;
const E2E_MUSIC_TRACK_ONE_ENCLOSURE_URL = `${E2E_ASSET_BASE_URL}/e2e-music-track-one-120s-330hz.mp3`;
const E2E_MUSIC_TRACK_TWO_ENCLOSURE_URL = `${E2E_ASSET_BASE_URL}/e2e-music-track-two-120s-294hz.mp3`;
const E2E_ADDBYRSS_WITH_POSITION_ENCLOSURE_URL = `${E2E_ASSET_BASE_URL}/e2e-addbyrss-with-position-60s-440hz.mp3`;
const E2E_ADDBYRSS_FRESH_ENCLOSURE_URL = `${E2E_ASSET_BASE_URL}/e2e-addbyrss-fresh-60s-440hz.mp3`;

// Real video fixture (h264 video track) for the mobile video mini->full transition E2E.
// Standalone video-medium channel; not added to any queue, so
// web media-player queue specs are unaffected. Mirror of apps/web/e2e/helpers/seedConstants.ts.
// PI id must NOT collide with embed fixtures (`EMBED_FIXTURE_VIDEO_FEED_PI_ID` = 876543213 in
// embed-fixture-constants.mjs) — those run after this block and DELETE BY podcast_index_id, which
// cascade-wipes the mobile video channel and breaks video-transition E2E (item not found).
const E2E_VIDEO_FEED_URL = 'https://e2e-seed-mobile-video.example/podcast.xml';
const E2E_VIDEO_FEED_PI_ID = 876543217;
const E2E_VIDEO_ASSET_BASE_URL = 'http://localhost:2111/e2e/videos';
const E2E_VIDEO_SHORT_ENCLOSURE_URL = `${E2E_VIDEO_ASSET_BASE_URL}/e2e-video-short-30s.mp4`;
const E2E_VIDEO_CHANNEL_ID_TEXT = 'e2eVideoChnl01';
const E2E_VIDEO_ITEM_ID_TEXT = 'e2eVideoItm001';
const E2E_VIDEO_CHANNEL_TITLE = 'E2E Video Transition Channel';
const E2E_VIDEO_ITEM_DURATION_SECONDS = 30;

// Non-live VOD HLS playlist for playback start. The enclosure MIME stays audio/mpeg so
// playback must classify the `.m3u8` path (the query does not change that). Unsubscribed
// and not queued, so list and queue specs keep their existing rows. The EVENT playlists
// are served beside the VOD playlist and are seeded as live-item enclosures.
const E2E_HLS_FEED_URL = 'https://e2e-seed-hls-vod.example/podcast.xml';
const E2E_HLS_FEED_PI_ID = 876543222;
const E2E_HLS_ASSET_BASE_URL = 'http://localhost:2111/e2e/hls';
const E2E_HLS_VOD_ENCLOSURE_URL = `${E2E_HLS_ASSET_BASE_URL}/e2e-hls-vod.m3u8?fixture=vod`;
const E2E_HLS_EVENT_PLAYLIST_URL = `${E2E_HLS_ASSET_BASE_URL}/e2e-hls-event.m3u8`;
const E2E_HLS_VIDEO_EVENT_PLAYLIST_URL = `${E2E_HLS_ASSET_BASE_URL}/e2e-hls-video-event.m3u8`;
const E2E_HLS_REWIND_EVENT_PLAYLIST_URL = `${E2E_HLS_ASSET_BASE_URL}/e2e-hls-rewind-event.m3u8`;
const E2E_HLS_CHANNEL_ID_TEXT = 'e2eHlsChnl001';
const E2E_HLS_VOD_ITEM_ID_TEXT = 'e2eHlsVodIt01';
const E2E_HLS_CHANNEL_TITLE = 'E2E HLS VOD Channel';
const E2E_HLS_VOD_ITEM_TITLE = 'E2E HLS VOD Episode';
const E2E_HLS_VOD_DURATION_SECONDS = 6;

// Playable live items (audio + video) for the web live-stream media-player specs. These live in
// their own channel rather than in `E2E_LIVESTREAM_CHANNEL_ID_TEXT` so the livestream header-image
// and controller-plumbing specs keep `a[href*="/podcast/livestream/"]:first` pointing at the
// enclosure-free item they assert against. The channel stays unsubscribed and its title avoids the
// word "livestream" so the subscribed-list filter spec still resolves a single match.
// Mirror of apps/web/e2e/helpers/seedConstants.ts.
const E2E_LIVE_AV_FEED_URL = 'https://e2e-seed-live-av.example/podcast.xml';
const E2E_LIVE_AV_FEED_PI_ID = 876543219;
const E2E_LIVE_AV_CHANNEL_ID_TEXT = 'e2eLiveAvChn01';
const E2E_LIVE_AV_CHANNEL_TITLE = 'E2E Live AV Channel';
const E2E_LIVE_AV_AUDIO_ITEM_ID_TEXT = 'e2eLiveAud001';
const E2E_LIVE_AV_AUDIO_ITEM_TITLE = 'E2E Live Audio Stream';
const E2E_LIVE_AV_VIDEO_ITEM_ID_TEXT = 'e2eLiveVid001';
const E2E_LIVE_AV_VIDEO_ITEM_TITLE = 'E2E Live Video Stream';
const E2E_LIVE_AV_HLS_AUDIO_ITEM_ID_TEXT = 'e2eLiveHlsA01';
const E2E_LIVE_AV_HLS_AUDIO_ITEM_TITLE = 'E2E Live HLS Audio Stream';
const E2E_LIVE_AV_HLS_VIDEO_ITEM_ID_TEXT = 'e2eLiveHlsV01';
const E2E_LIVE_AV_HLS_VIDEO_ITEM_TITLE = 'E2E Live HLS Video Stream';
const E2E_LIVE_AV_HLS_REWIND_ITEM_ID_TEXT = 'e2eLiveHlsRw01';
const E2E_LIVE_AV_HLS_REWIND_ITEM_TITLE = 'E2E Live HLS Rewind Stream';
const E2E_LIVE_AV_SCHEDULED_ITEM_ID_TEXT = 'e2eLiveSched01';
const E2E_LIVE_AV_SCHEDULED_ITEM_TITLE = 'E2E Scheduled Livestream';
const E2E_LIVE_AV_LATER_SCHEDULED_ITEM_ID_TEXT = 'e2eLiveSched02';
const E2E_LIVE_AV_LATER_SCHEDULED_ITEM_TITLE = 'E2E Later Scheduled Livestream';
const E2E_LIVE_AV_STALE_SCHEDULED_ITEM_ID_TEXT = 'e2eLiveStale01';
const E2E_LIVE_AV_STALE_SCHEDULED_ITEM_TITLE = 'E2E Stale Scheduled Livestream';
const E2E_LIVE_AV_ENDED_ITEM_ID_TEXT = 'e2eLiveEnded01';
const E2E_LIVE_AV_ENDED_ITEM_TITLE = 'E2E Ended Livestream';

const E2E_EMBED_VIDEO_ITEM_ID_TEXT = 'e2eEmbVidItem01';

const E2E_ITEM_CHAPTER_INTRO_ID_TEXT = 'e2eChapIntro01';
const E2E_ITEM_CHAPTER_TOPIC_ID_TEXT = 'e2eChapTopic01';
/* eslint-enable @typescript-eslint/no-unused-vars */

const SEED_MEDIA_FIXTURES_ONLY = process.env.SEED_MEDIA_FIXTURES_ONLY === 'true';
const E2E_USER_EMAIL = 'e2e-user@example.com';

const OPML_IMPORT_KEY_PREFIX = 'opml:import:';
const OPML_IMPORT_HOURLY_KEY_PREFIX = 'opml:import:hourly:';

async function insertSeedChannelDescription(client, channelId, value) {
  const prepared = seedDescriptionForStorage(value);
  await client.query(
    `INSERT INTO channel_description (channel_id, value, preview)
     VALUES ($1, $2, $3)`,
    [channelId, prepared.value, prepared.preview]
  );
}

async function insertSeedItemDescription(client, itemId, value) {
  const prepared = seedDescriptionForStorage(value);
  await client.query(
    `INSERT INTO item_description (item_id, value, preview)
     VALUES ($1, $2, $3)`,
    [itemId, prepared.value, prepared.preview]
  );
}

/** Counts on every seeded popularity row. Day stays 0, so Top for the day is an empty list. */
const E2E_POPULARITY_COUNTS = { day: 0, week: 2, month: 3, allTime: 5 };

async function insertSeedChannelPopularity(client, channelId) {
  await client.query(
    `INSERT INTO stats_popularity_channel (channel_id, day_count, week_count, month_count, all_time_count)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      channelId,
      E2E_POPULARITY_COUNTS.day,
      E2E_POPULARITY_COUNTS.week,
      E2E_POPULARITY_COUNTS.month,
      E2E_POPULARITY_COUNTS.allTime,
    ]
  );
}

async function insertSeedItemPopularity(client, itemId) {
  await client.query(
    `INSERT INTO stats_popularity_item (item_id, day_count, week_count, month_count, all_time_count)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      itemId,
      E2E_POPULARITY_COUNTS.day,
      E2E_POPULARITY_COUNTS.week,
      E2E_POPULARITY_COUNTS.month,
      E2E_POPULARITY_COUNTS.allTime,
    ]
  );
}

async function scanKeysByMatch(redis, match) {
  const keys = [];
  let cursor = '0';
  do {
    const [nextCursor, batch] = await redis.scan(cursor, 'MATCH', match, 'COUNT', '200');
    cursor = nextCursor;
    if (batch.length > 0) {
      keys.push(...batch);
    }
  } while (cursor !== '0');
  return keys;
}

async function clearOpmlImportKeyvalState(accountId) {
  const redis = new Redis({
    host: KEYVALDB_HOST,
    port: KEYVALDB_PORT,
    password: KEYVALDB_PASSWORD || undefined,
    db: KEYVALDB_DB,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
  });

  try {
    // With enableOfflineQueue:false, a command issued before the socket is
    // connected throws "Stream isn't writeable". lazyConnect + an awaited
    // connect() guarantees readiness first while keeping fail-fast semantics.
    await redis.connect();

    // 1) Remove all hourly-cap keys for this account.
    const hourlyKeys = await scanKeysByMatch(
      redis,
      `${OPML_IMPORT_HOURLY_KEY_PREFIX}${accountId}:*`
    );
    if (hourlyKeys.length > 0) {
      await redis.del(...hourlyKeys);
    }

    // 2) Remove report/status entries for this account (requestId-keyed) without touching
    // other accounts. Keep this scoped by checking cached JSON.accountId.
    const allOpmlKeys = await scanKeysByMatch(redis, `${OPML_IMPORT_KEY_PREFIX}*`);
    const accountScopedReportKeys = [];
    for (const key of allOpmlKeys) {
      if (key.startsWith(OPML_IMPORT_HOURLY_KEY_PREFIX)) {
        continue;
      }
      const raw = await redis.get(key);
      if (!raw) {
        continue;
      }
      try {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          'accountId' in parsed &&
          parsed.accountId === accountId
        ) {
          accountScopedReportKeys.push(key);
        }
      } catch {
        // Non-JSON / unexpected shape: ignore.
      }
    }
    if (accountScopedReportKeys.length > 0) {
      await redis.del(...accountScopedReportKeys);
    }

    console.log(
      `Cleared OPML Valkey state for account ${accountId} (hourly=${hourlyKeys.length}, reports=${accountScopedReportKeys.length})`
    );
  } finally {
    redis.disconnect();
  }
}

// Playback keys name account sessions. Seeding replaces those rows, so a leftover
// active session would make the next client treat playback as happening elsewhere.
async function clearPlaybackKeyvalState(accountId) {
  const redis = new Redis({
    host: KEYVALDB_HOST,
    port: KEYVALDB_PORT,
    password: KEYVALDB_PASSWORD || undefined,
    db: KEYVALDB_DB,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
  });

  try {
    await redis.connect();

    const accountKeys = await scanKeysByMatch(redis, `podverse:playback:${accountId}:*`);
    const commandKeys = await scanKeysByMatch(redis, 'podverse:playback:command:*');
    const accountCommandKeys = [];
    for (const key of commandKeys) {
      const raw = await redis.get(key);
      if (!raw) {
        continue;
      }
      try {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          'account_id' in parsed &&
          parsed.account_id === accountId
        ) {
          accountCommandKeys.push(key);
        }
      } catch {
        // Non-JSON / unexpected shape: ignore.
      }
    }

    const keys = [...accountKeys, ...accountCommandKeys];
    if (keys.length > 0) {
      await redis.del(...keys);
    }

    console.log(
      `Cleared playback Valkey state for account ${accountId} (account=${accountKeys.length}, commands=${accountCommandKeys.length})`
    );
  } finally {
    redis.disconnect();
  }
}

async function upsertE2eBoostSenderGuid(client, accountId) {
  await client.query(
    `INSERT INTO "account_metaboost" (account_id, sender_guid)
     VALUES ($1, $2)
     ON CONFLICT (account_id) DO UPDATE SET sender_guid = EXCLUDED.sender_guid`,
    [accountId, E2E_BOOST_SENDER_GUID]
  );
}

async function resolveSeedAccountId(client, passwordHash, invitePlaceholderPasswordHash) {
  if (SEED_MEDIA_FIXTURES_ONLY) {
    const existing = await client.query(
      `SELECT a.id
       FROM account a
       INNER JOIN account_credentials ac ON ac.account_id = a.id
       WHERE ac.email = $1
       LIMIT 1`,
      [E2E_USER_EMAIL]
    );

    if (existing.rows.length > 0) {
      console.log(`Using existing fixture account ${E2E_USER_EMAIL} (id ${existing.rows[0].id})`);
      await upsertE2eBoostSenderGuid(client, existing.rows[0].id);
      return existing.rows[0].id;
    }

    const idText = crypto.randomBytes(8).toString('hex').slice(0, 15);
    const accountResult = await client.query(
      `INSERT INTO "account" (id_text, verified, sharable_status_id)
       VALUES ($1, true, 1)
       RETURNING id`,
      [idText]
    );
    const accountId = accountResult.rows[0].id;

    await client.query(
      `INSERT INTO "account_credentials" (account_id, email, password)
       VALUES ($1, $2, $3)`,
      [accountId, E2E_USER_EMAIL, passwordHash]
    );

    console.log(`Created fixture account ${E2E_USER_EMAIL} (id ${accountId})`);
    await upsertE2eBoostSenderGuid(client, accountId);
    return accountId;
  }

  // Truncate tables used by E2E tests (order matters for FK constraints)
  await client.query(`TRUNCATE TABLE "account_credentials" CASCADE`);
  await client.query(`TRUNCATE TABLE "account" CASCADE`);

  const idText = crypto.randomBytes(8).toString('hex').slice(0, 15);

  const accountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [idText]
  );

  const accountId = accountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [accountId, E2E_USER_EMAIL, passwordHash]
  );

  const membershipExpiresAt = new Date();
  membershipExpiresAt.setUTCDate(membershipExpiresAt.getUTCDate() + 30);
  const membershipStartsAt = new Date();

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [accountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [accountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [accountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, true, true, $2, NOW())`,
    [accountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const staleTermsIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const staleTermsAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [staleTermsIdText]
  );
  const staleTermsAccountId = staleTermsAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [staleTermsAccountId, E2E_STALE_TERMS_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [staleTermsAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [staleTermsAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [staleTermsAccountId, E2E_OUTDATED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, true, true, $2, NOW())`,
    [staleTermsAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const inviteIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const inviteAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, false, 1)
     RETURNING id`,
    [inviteIdText]
  );
  const inviteAccountId = inviteAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, username, password)
     VALUES ($1, NULL, $2, $3)`,
    [inviteAccountId, 'e2e_invite_user', invitePlaceholderPasswordHash]
  );

  const inviteMembershipExpiresAt = new Date();
  inviteMembershipExpiresAt.setUTCDate(inviteMembershipExpiresAt.getUTCDate() + 30);
  const inviteMembershipStartsAt = new Date();

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [inviteAccountId, inviteMembershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [inviteAccountId, inviteMembershipStartsAt, inviteMembershipExpiresAt]
  );

  const setPasswordExpiresAt = new Date();
  setPasswordExpiresAt.setUTCFullYear(setPasswordExpiresAt.getUTCFullYear() + 1);

  await client.query(
    `INSERT INTO "account_set_password" (account_id, set_password_token, set_password_token_expires_at)
     VALUES ($1, $2, $3)`,
    [inviteAccountId, E2E_SET_PASSWORD_INVITE_TOKEN, setPasswordExpiresAt.toISOString()]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, true, true, $2, NOW())`,
    [inviteAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const undecidedIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const undecidedAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [undecidedIdText]
  );
  const undecidedAccountId = undecidedAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [undecidedAccountId, E2E_TASTE_PROFILE_CONSENT_UNDECIDED_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [undecidedAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [undecidedAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [undecidedAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, false, NULL, NULL, NULL)`,
    [undecidedAccountId]
  );

  const consentOrderIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const consentOrderAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [consentOrderIdText]
  );
  const consentOrderAccountId = consentOrderAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [consentOrderAccountId, E2E_CONSENT_ORDER_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [consentOrderAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [consentOrderAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [consentOrderAccountId, E2E_OUTDATED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, false, NULL, NULL, NULL)`,
    [consentOrderAccountId]
  );

  const sessionsIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const sessionsAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [sessionsIdText]
  );
  const sessionsAccountId = sessionsAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [sessionsAccountId, E2E_SESSIONS_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [sessionsAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [sessionsAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [sessionsAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, false, false, $2, NOW())`,
    [sessionsAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const apiKeysIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const apiKeysAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [apiKeysIdText]
  );
  const apiKeysAccountId = apiKeysAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [apiKeysAccountId, E2E_API_KEYS_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [apiKeysAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [apiKeysAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [apiKeysAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, false, false, $2, NOW())`,
    [apiKeysAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const apiKeysExpiredEndsAt = new Date();
  apiKeysExpiredEndsAt.setUTCDate(apiKeysExpiredEndsAt.getUTCDate() - 1);
  const apiKeysExpiredStartsAt = new Date(apiKeysExpiredEndsAt.getTime());
  apiKeysExpiredStartsAt.setUTCDate(apiKeysExpiredStartsAt.getUTCDate() - 30);

  const apiKeysExpiredIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const apiKeysExpiredAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [apiKeysExpiredIdText]
  );
  const apiKeysExpiredAccountId = apiKeysExpiredAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [apiKeysExpiredAccountId, E2E_API_KEYS_EXPIRED_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [apiKeysExpiredAccountId, apiKeysExpiredEndsAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [apiKeysExpiredAccountId, apiKeysExpiredStartsAt, apiKeysExpiredEndsAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [apiKeysExpiredAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, false, false, $2, NOW())`,
    [apiKeysExpiredAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const apiKeysNoneIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const apiKeysNoneAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [apiKeysNoneIdText]
  );
  const apiKeysNoneAccountId = apiKeysNoneAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [apiKeysNoneAccountId, E2E_API_KEYS_NONE_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [apiKeysNoneAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, false, false, $2, NOW())`,
    [apiKeysNoneAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const tasteProfileIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const tasteProfileAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [tasteProfileIdText]
  );
  const tasteProfileAccountId = tasteProfileAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [tasteProfileAccountId, E2E_TASTE_PROFILE_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [tasteProfileAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [tasteProfileAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [tasteProfileAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, true, true, $2, NOW())`,
    [tasteProfileAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const tasteProfileConsentStaleIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const tasteProfileConsentStaleAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [tasteProfileConsentStaleIdText]
  );
  const tasteProfileConsentStaleAccountId = tasteProfileConsentStaleAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [tasteProfileConsentStaleAccountId, E2E_TASTE_PROFILE_CONSENT_STALE_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [tasteProfileConsentStaleAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [tasteProfileConsentStaleAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [tasteProfileConsentStaleAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, true, true, $2, NOW() - INTERVAL '30 days')`,
    [tasteProfileConsentStaleAccountId, E2E_OUTDATED_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  const v4vAgreeStaleYesIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const v4vAgreeStaleYesAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [v4vAgreeStaleYesIdText]
  );
  const v4vAgreeStaleYesAccountId = v4vAgreeStaleYesAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [v4vAgreeStaleYesAccountId, E2E_V4V_AGREE_STALE_YES_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [v4vAgreeStaleYesAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [v4vAgreeStaleYesAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [v4vAgreeStaleYesAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at,
       value_for_value_accepted,
       value_for_value_agreement_version,
       value_for_value_decided_at
     )
     VALUES ($1, true, true, $2, NOW(), true, $3, NOW())`,
    [
      v4vAgreeStaleYesAccountId,
      E2E_TASTE_PROFILE_AGREEMENT_VERSION,
      E2E_OUTDATED_VALUE_FOR_VALUE_AGREEMENT_VERSION,
    ]
  );

  const v4vAgreeStaleNoIdText = crypto.randomBytes(8).toString('hex').slice(0, 15);
  const v4vAgreeStaleNoAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [v4vAgreeStaleNoIdText]
  );
  const v4vAgreeStaleNoAccountId = v4vAgreeStaleNoAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [v4vAgreeStaleNoAccountId, E2E_V4V_AGREE_STALE_NO_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [v4vAgreeStaleNoAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [v4vAgreeStaleNoAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [v4vAgreeStaleNoAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at,
       value_for_value_accepted,
       value_for_value_agreement_version,
       value_for_value_decided_at
     )
     VALUES ($1, true, true, $2, NOW(), true, $3, NOW())`,
    [
      v4vAgreeStaleNoAccountId,
      E2E_TASTE_PROFILE_AGREEMENT_VERSION,
      E2E_OUTDATED_VALUE_FOR_VALUE_AGREEMENT_VERSION,
    ]
  );

  console.log(`Seeded 1 test user: e2e-user@example.com`);
  console.log(
    `Seeded Taste Profile consent undecided user: ${E2E_TASTE_PROFILE_CONSENT_UNDECIDED_EMAIL}`
  );
  console.log(`Seeded consent-order user: ${E2E_CONSENT_ORDER_EMAIL}`);
  console.log(`Seeded sessions user: ${E2E_SESSIONS_EMAIL}`);
  console.log(`Seeded API keys user: ${E2E_API_KEYS_EMAIL}`);
  console.log(`Seeded API keys expired user: ${E2E_API_KEYS_EXPIRED_EMAIL}`);
  console.log(`Seeded API keys no-membership user: ${E2E_API_KEYS_NONE_EMAIL}`);
  console.log(`Seeded stale-terms user: ${E2E_STALE_TERMS_EMAIL}`);
  console.log(`Seeded taste-profile user: ${E2E_TASTE_PROFILE_EMAIL}`);
  console.log(`Seeded Taste Profile consent stale user: ${E2E_TASTE_PROFILE_CONSENT_STALE_EMAIL}`);
  console.log(`Seeded Value for Value agreement stale Yes user: ${E2E_V4V_AGREE_STALE_YES_EMAIL}`);
  console.log(`Seeded Value for Value agreement stale No user: ${E2E_V4V_AGREE_STALE_NO_EMAIL}`);
  console.log(
    `Seeded invite set-password token for account id ${inviteAccountId} (username e2e_invite_user)`
  );

  const seoPublicProfileResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [E2E_SEO_PUBLIC_PROFILE_ID_TEXT]
  );
  const seoPublicProfileAccountId = seoPublicProfileResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_profile" (account_id, display_name, bio)
     VALUES ($1, $2, $3)`,
    [
      seoPublicProfileAccountId,
      'E2E SEO Public Profile',
      'Deterministic public profile for SEO E2E tests.',
    ]
  );

  console.log(`Seeded SEO public profile: ${E2E_SEO_PUBLIC_PROFILE_ID_TEXT}`);

  const perfAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [E2E_PERF_ACCOUNT_ID_TEXT]
  );
  const perfAccountId = perfAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [perfAccountId, E2E_PERF_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [perfAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [perfAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [perfAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  // An undecided listen-stats row opens the consent prompt over the tab shell. This account is a
  // normal signed-in library, so the decision is already recorded.
  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, true, true, $2, NOW())`,
    [perfAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  console.log(`Seeded perf user: ${E2E_PERF_EMAIL}`);

  const changePasswordAccountResult = await client.query(
    `INSERT INTO "account" (id_text, verified, sharable_status_id)
     VALUES ($1, true, 1)
     RETURNING id`,
    [E2E_CHANGE_PASSWORD_WEB_ID_TEXT]
  );
  const changePasswordAccountId = changePasswordAccountResult.rows[0].id;

  await client.query(
    `INSERT INTO "account_credentials" (account_id, email, password)
     VALUES ($1, $2, $3)`,
    [changePasswordAccountId, E2E_CHANGE_PASSWORD_WEB_EMAIL, passwordHash]
  );

  await client.query(
    `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
     VALUES ($1, 1, $2)`,
    [changePasswordAccountId, membershipExpiresAt]
  );
  await client.query(
    `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
     VALUES ($1, 'trial', $2, $3)`,
    [changePasswordAccountId, membershipStartsAt, membershipExpiresAt]
  );

  await client.query(
    `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
     VALUES ($1, $2, NOW())`,
    [changePasswordAccountId, E2E_CONFIGURED_TERMS_VERSION]
  );

  // Listen-stats is already decided so the consent prompt does not cover Settings.
  await client.query(
    `INSERT INTO "account_settings" (
       account_id,
       allow_listen_stats,
       listen_stats_accepted,
       listen_stats_agreement_version,
       listen_stats_decided_at
     )
     VALUES ($1, true, true, $2, NOW())`,
    [changePasswordAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
  );

  console.log(`Seeded change-password user: ${E2E_CHANGE_PASSWORD_WEB_EMAIL}`);

  const changePasswordMobileAccounts = [
    {
      email: E2E_CHANGE_PASSWORD_IOS_EMAIL,
      idText: E2E_CHANGE_PASSWORD_IOS_ID_TEXT,
    },
    {
      email: E2E_CHANGE_PASSWORD_ANDROID_EMAIL,
      idText: E2E_CHANGE_PASSWORD_ANDROID_ID_TEXT,
    },
  ];

  for (const changePasswordMobileAccount of changePasswordMobileAccounts) {
    const changePasswordMobileAccountResult = await client.query(
      `INSERT INTO "account" (id_text, verified, sharable_status_id)
       VALUES ($1, true, 1)
       RETURNING id`,
      [changePasswordMobileAccount.idText]
    );
    const changePasswordMobileAccountId = changePasswordMobileAccountResult.rows[0].id;

    await client.query(
      `INSERT INTO "account_credentials" (account_id, email, password)
       VALUES ($1, $2, $3)`,
      [changePasswordMobileAccountId, changePasswordMobileAccount.email, passwordHash]
    );

    await client.query(
      `INSERT INTO "account_membership_status" (account_id, account_membership_id, membership_expires_at)
       VALUES ($1, 1, $2)`,
      [changePasswordMobileAccountId, membershipExpiresAt]
    );
    await client.query(
      `INSERT INTO "billing_membership_grant" (account_id, source, starts_at, ends_at)
       VALUES ($1, 'trial', $2, $3)`,
      [changePasswordMobileAccountId, membershipStartsAt, membershipExpiresAt]
    );

    await client.query(
      `INSERT INTO "account_terms_acceptance" (account_id, terms_version, accepted_at)
       VALUES ($1, $2, NOW())`,
      [changePasswordMobileAccountId, E2E_CONFIGURED_TERMS_VERSION]
    );

    // Listen-stats is already decided so the consent prompt does not cover Settings.
    await client.query(
      `INSERT INTO "account_settings" (
         account_id,
         allow_listen_stats,
         listen_stats_accepted,
         listen_stats_agreement_version,
         listen_stats_decided_at
       )
       VALUES ($1, true, true, $2, NOW())`,
      [changePasswordMobileAccountId, E2E_TASTE_PROFILE_AGREEMENT_VERSION]
    );

    console.log(`Seeded change-password user: ${changePasswordMobileAccount.email}`);
  }

  await upsertE2eBoostSenderGuid(client, accountId);
  return accountId;
}

async function deleteE2eQueueByIdText(client, queueIdText) {
  await client.query(
    `DELETE FROM queue_resource WHERE queue_id IN (SELECT id FROM queue WHERE id_text = $1)`,
    [queueIdText]
  );
  await client.query(`DELETE FROM queue WHERE id_text = $1`, [queueIdText]);
}

async function seedMediaPlayerAndEmbedFixtures(client, accountId) {
  await syncE2eFixtureImageUrls(client);

  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1`, [E2E_LIVESTREAM_FEED_PI_ID]);

  const e2eFeedUrl = 'https://e2e-seed-livestream.example/podcast.xml';
  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [e2eFeedUrl, E2E_LIVESTREAM_FEED_PI_ID]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       'E2E Livestream Channel'
     )
     RETURNING id`,
    [E2E_LIVESTREAM_CHANNEL_ID_TEXT, feedId]
  );
  const channelId = channelResult.rows[0].id;

  // Required for API GET /channel/:id — ChannelController treats channels without channel_about as unparsed (404).
  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);

  await insertSeedChannelDescription(
    client,
    channelId,
    'E2E seeded channel for livestream header image Playwright test.'
  );

  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, 'https://e2e-seed-livestream.example/channel-art.png', 1400)`,
    [channelId]
  );

  const itemResult = await client.query(
    `INSERT INTO item (
       id_text,
       channel_id,
       guid,
       pub_date,
       title,
       item_flag_status_id
     )
     VALUES ($1, $2, $3, NOW(), 'E2E Livestream Item', 1)
     RETURNING id`,
    [
      E2E_LIVESTREAM_ITEM_ID_TEXT,
      channelId,
      'https://e2e-seed-livestream.example/item-guid/e2e-live-1',
    ]
  );
  const itemId = itemResult.rows[0].id;

  await client.query(
    `INSERT INTO live_item (item_id, live_item_status_id, start_time)
     VALUES ($1, (SELECT id FROM live_item_status WHERE status = 'live' LIMIT 1), NOW())`,
    [itemId]
  );

  await client.query(`UPDATE channel SET may_have_live_items = true WHERE id = $1`, [channelId]);

  console.log(
    `Seeded livestream E2E channel ${E2E_LIVESTREAM_CHANNEL_ID_TEXT} (item ${E2E_LIVESTREAM_ITEM_ID_TEXT})`
  );

  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_PODCAST_FEED_PI_ID,
    E2E_PODCAST_FEED_URL,
  ]);

  const podcastFeedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_PODCAST_FEED_URL, E2E_PODCAST_FEED_PI_ID]
  );
  const podcastFeedId = podcastFeedResult.rows[0].id;

  await client.query(
    `INSERT INTO feed_log (feed_id, last_finished_parse_time, last_failed_parse_time)
     VALUES ($1, $2, $3)`,
    [podcastFeedId, '2024-01-01T12:00:00.000Z', '2024-01-02T12:00:00.000Z']
  );

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [podcastFeedId]
  );

  const podcastChannelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       'E2E Podcast Seed Channel'
     )
     RETURNING id`,
    [E2E_PODCAST_CHANNEL_ID_TEXT, podcastFeedId]
  );
  const podcastChannelId = podcastChannelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [podcastChannelId]);

  await client.query(
    `INSERT INTO channel_meta_boost (channel_id, standard, node)
     VALUES ($1, 'mbrss-v1', 'https://example.com/v1/s/mbrss-v1/boost/e2e/')`,
    [podcastChannelId]
  );
  const podcastChannelValueResult = await client.query(
    `INSERT INTO channel_value (channel_id, type, method, suggested)
     VALUES ($1, 'lightning', 'keysend', NULL)
     RETURNING id`,
    [podcastChannelId]
  );
  await client.query(
    `INSERT INTO channel_value_recipient (channel_value_id, type, address, split, name, fee)
     VALUES ($1, 'node', $2, 100, 'E2E Podcast Host', false)`,
    [podcastChannelValueResult.rows[0].id, E2E_ITEM_VALUE_RECIPIENT_ADDRESS]
  );

  // Ids match apps/mobile/src/migration/v4/e2eFixture.ts. v4E2eUnkn01 is removed and not
  // inserted, so the lookup answers that it is not here and the phone keeps the cached address.
  await client.query(
    `DELETE FROM legacy_id_map
     WHERE legacy_kind = 'podcast'
       AND legacy_id IN ('v4E2eChan01', 'v4E2eFeed01', 'v4E2eBlkd01', 'v4E2eUnkn01')`
  );
  await client.query(
    `INSERT INTO legacy_id_map (
       legacy_kind, legacy_id, v5_kind, v5_id_text, resolve_key, v4_feed_url, status
     )
     VALUES
       ('podcast', 'v4E2eChan01', 'channel', $1, NULL, NULL, 'mapped'),
       ('podcast', 'v4E2eFeed01', 'channel', NULL, NULL, $2, 'unresolved'),
       ('podcast', 'v4E2eBlkd01', 'channel', NULL, NULL, NULL, 'dropped')`,
    [E2E_PODCAST_CHANNEL_ID_TEXT, E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL]
  );
  await insertSeedChannelPopularity(client, podcastChannelId);
  await insertSeedChannelDescription(
    client,
    podcastChannelId,
    'E2E seeded channel for deterministic media-player podcast tests.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [podcastChannelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );
  await client.query(
    `INSERT INTO person (id_text, name_key, display_name, channel_cast_count)
     VALUES ($1, public.person_name_key($2), $2, 1)
     ON CONFLICT (name_key, distinction_key) DO UPDATE
       SET channel_cast_count = GREATEST(person.channel_cast_count, EXCLUDED.channel_cast_count)
     RETURNING id, id_text`,
    ['e2ePersHost1', 'E2E Channel Host']
  );
  const hostPerson = (
    await client.query(
      `SELECT id, id_text FROM person WHERE name_key = public.person_name_key($1)`,
      ['E2E Channel Host']
    )
  ).rows[0];
  await client.query(
    `INSERT INTO channel_person (
       channel_id, name, role, person_group, href, person_id, person_id_text
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      podcastChannelId,
      'E2E Channel Host',
      'host',
      'cast',
      'https://e2e-seed-podcast.example/host',
      hostPerson.id,
      hostPerson.id_text,
    ]
  );

  await deleteE2eQueueByIdText(client, E2E_PODCAST_QUEUE_ID_TEXT);

  const podcastQueueResult = await client.query(
    `INSERT INTO queue (id_text, account_id, medium_id, is_active_queue)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'av' LIMIT 1),
       true
     )
     RETURNING id`,
    [E2E_PODCAST_QUEUE_ID_TEXT, accountId]
  );
  const podcastQueueId = podcastQueueResult.rows[0].id;

  async function insertPodcastItem({
    idText,
    guidSlug,
    title,
    enclosureUrl,
    pubDateOffsetSeconds = 0,
  }) {
    const itemResult = await client.query(
      `INSERT INTO item (
         id_text,
         channel_id,
         guid,
         pub_date,
         title,
         item_flag_status_id
       )
       VALUES ($1, $2, $3, NOW() - ($5::int * INTERVAL '1 second'), $4, 1)
       RETURNING id`,
      [idText, podcastChannelId, `${E2E_PODCAST_FEED_URL}#${guidSlug}`, title, pubDateOffsetSeconds]
    );
    const itemId = itemResult.rows[0].id;

    await client.query(
      `INSERT INTO item_about (item_id, duration)
       VALUES ($1, $2)`,
      [itemId, E2E_PODCAST_ITEM_RESUME_DURATION_SECONDS]
    );
    await insertSeedItemDescription(
      client,
      itemId,
      `${title} deterministic E2E media-player fixture.`
    );
    await client.query(
      `INSERT INTO item_image (item_id, url, image_width_size)
       VALUES ($1, $2, 1400)`,
      [itemId, E2E_FIXTURE_ITEM_IMAGE_URL]
    );

    const enclosureResult = await client.query(
      `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
       VALUES ($1, 'audio/mpeg', 0, 24, true)
       RETURNING id`,
      [itemId]
    );
    const enclosureId = enclosureResult.rows[0].id;

    await client.query(
      `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
       VALUES ($1, $2, 'audio/mpeg')`,
      [enclosureId, enclosureUrl]
    );

    // A value-enabled feed declares Lightning keysend for its episodes, and every surface that
    // offers value-for-value asks the item whether it has a value block with a payable recipient.
    const itemValueResult = await client.query(
      `INSERT INTO item_value (item_id, type, method, suggested)
       VALUES ($1, 'lightning', 'keysend', $2)
       RETURNING id`,
      [itemId, E2E_ITEM_VALUE_SUGGESTED_BTC]
    );
    await client.query(
      `INSERT INTO item_value_recipient (item_value_id, type, address, split, name, fee)
       VALUES ($1, 'node', $2, 100, 'E2E Podcast Host', false)`,
      [itemValueResult.rows[0].id, E2E_ITEM_VALUE_RECIPIENT_ADDRESS]
    );

    return itemId;
  }

  const resumePositiveItemId = await insertPodcastItem({
    idText: E2E_PODCAST_ITEM_RESUME_P_POS_ID_TEXT,
    guidSlug: 'resume-positive',
    title: 'E2E Podcast Resume P > 0',
    enclosureUrl: E2E_PODCAST_RESUME_ENCLOSURE_URL,
    pubDateOffsetSeconds: 0,
  });
  await client.query(
    `INSERT INTO person (id_text, name_key, display_name, item_appearance_count)
     VALUES ($1, public.person_name_key($2), $2, 1)
     ON CONFLICT (name_key, distinction_key) DO UPDATE
       SET item_appearance_count = GREATEST(person.item_appearance_count, EXCLUDED.item_appearance_count)
     RETURNING id`,
    ['e2ePersGuest', 'E2E Episode Guest']
  );
  const guestPerson = (
    await client.query(
      `SELECT id, id_text FROM person WHERE name_key = public.person_name_key($1)`,
      ['E2E Episode Guest']
    )
  ).rows[0];
  await client.query(
    `INSERT INTO item_person (item_id, name, role, person_group, href, person_id, person_id_text)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      resumePositiveItemId,
      'E2E Episode Guest',
      'guest',
      'cast',
      'https://e2e-seed-podcast.example/guest',
      guestPerson.id,
      guestPerson.id_text,
    ]
  );
  await client.query(
    `INSERT INTO channel_item_person_count (channel_id, person_id, item_count)
     VALUES ($1, $2, 1)
     ON CONFLICT (channel_id, person_id) DO UPDATE SET item_count = EXCLUDED.item_count`,
    [podcastChannelId, guestPerson.id]
  );
  await client.query(`UPDATE channel SET person_appearance_count = 1 WHERE id = $1`, [
    podcastChannelId,
  ]);
  const resumeNearEndItemId = await insertPodcastItem({
    idText: E2E_PODCAST_ITEM_RESUME_NEAR_END_ID_TEXT,
    guidSlug: 'resume-near-end',
    title: 'E2E Podcast Resume Near End',
    enclosureUrl: E2E_PODCAST_RESUME_ENCLOSURE_URL,
    pubDateOffsetSeconds: 3600,
  });
  await insertPodcastItem({
    idText: E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT,
    guidSlug: 'resume-none',
    title: 'E2E Podcast No Stored Position',
    enclosureUrl: E2E_PODCAST_RESUME_ENCLOSURE_URL,
    pubDateOffsetSeconds: 7200,
  });
  const chapteredItemId = await insertPodcastItem({
    idText: E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT,
    guidSlug: 'chaptered',
    title: 'E2E Podcast With Chapters',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
    pubDateOffsetSeconds: 10800,
  });
  await insertSeedItemPopularity(client, chapteredItemId);
  // Older than the episodes newest-first lists put in row 0. The marquee episodes are older than
  // this one, so those lists keep their row-0 episode.
  const longNotesItemId = await insertPodcastItem({
    idText: E2E_PODCAST_ITEM_LONG_NOTES_ID_TEXT,
    guidSlug: 'long-show-notes',
    title: 'E2E Long Show Notes',
    enclosureUrl: E2E_PODCAST_RESUME_ENCLOSURE_URL,
    pubDateOffsetSeconds: 14400,
  });
  const longNotes = seedDescriptionForStorage(E2E_PODCAST_ITEM_LONG_NOTES_VALUE);
  if (longNotes.preview !== E2E_PODCAST_ITEM_LONG_NOTES_PREVIEW) {
    throw new Error('Long show notes preview does not match the stored markdown');
  }
  await client.query(
    `UPDATE item_description
     SET value = $2, preview = $3, is_truncated = true, source_length = $4
     WHERE item_id = $1`,
    [
      longNotesItemId,
      longNotes.value,
      E2E_PODCAST_ITEM_LONG_NOTES_PREVIEW,
      E2E_PODCAST_ITEM_LONG_NOTES_SOURCE_LENGTH,
    ]
  );
  await client.query(`UPDATE item_about SET website_link_url = $2 WHERE item_id = $1`, [
    longNotesItemId,
    E2E_PODCAST_ITEM_LONG_NOTES_LINK_URL,
  ]);

  await insertPodcastItem({
    idText: E2E_PODCAST_ITEM_MARQUEE_TITLE_ID_TEXT,
    guidSlug: 'marquee-title',
    title: E2E_PODCAST_ITEM_MARQUEE_TITLE,
    enclosureUrl: E2E_PODCAST_RESUME_ENCLOSURE_URL,
    pubDateOffsetSeconds: 21600,
  });
  const marqueeChapterItemId = await insertPodcastItem({
    idText: E2E_PODCAST_ITEM_MARQUEE_CHAPTER_ID_TEXT,
    guidSlug: 'marquee-chapter',
    title: E2E_PODCAST_ITEM_MARQUEE_CHAPTER_EPISODE_TITLE,
    enclosureUrl: E2E_PODCAST_RESUME_ENCLOSURE_URL,
    pubDateOffsetSeconds: 25200,
  });

  // [1, 30) and [30, 60) do not overlap, so a playhead in each range names a different chapter.
  const marqueeChaptersFeedResult = await client.query(
    `INSERT INTO item_chapters_feed (item_id, url, type)
     VALUES ($1, 'https://e2e-seed-podcast.example/marquee-chapters.json', 'application/json')
     RETURNING id`,
    [marqueeChapterItemId]
  );
  const marqueeChaptersFeedId = marqueeChaptersFeedResult.rows[0].id;

  await client.query(`INSERT INTO item_chapters_feed_log (item_chapters_feed_id) VALUES ($1)`, [
    marqueeChaptersFeedId,
  ]);

  const marqueeChaptersObjectResult = await client.query(
    `INSERT INTO item_chapters_object (item_chapters_feed_id, title)
     VALUES ($1, $2)
     RETURNING id`,
    [marqueeChaptersFeedId, E2E_PODCAST_ITEM_MARQUEE_CHAPTER_EPISODE_TITLE]
  );
  const marqueeChaptersObjectId = marqueeChaptersObjectResult.rows[0].id;

  await client.query(
    `INSERT INTO item_chapter (
       id_text,
       item_chapters_object_id,
       data_hash,
       start_time,
       end_time,
       title,
       web_url,
       table_of_contents
     )
     VALUES
       (
         $1,
         $2,
         '44444444444444444444444444444444',
         $3,
         30,
         $4,
         $5,
         true
       ),
       (
         $6,
         $2,
         '55555555555555555555555555555555',
         30,
         $7,
         $8,
         $9,
         true
       )`,
    [
      E2E_PODCAST_ITEM_MARQUEE_CHAPTER_ROW_ID_TEXT,
      marqueeChaptersObjectId,
      E2E_CHAPTER_ONE_START_SECONDS,
      E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TITLE,
      E2E_PODCAST_ITEM_MARQUEE_CHAPTER_WEB_URL,
      E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TWO_ROW_ID_TEXT,
      E2E_PODCAST_ITEM_RESUME_DURATION_SECONDS,
      E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TWO_TITLE,
      E2E_PODCAST_ITEM_MARQUEE_CHAPTER_TWO_WEB_URL,
    ]
  );

  // Older than the other seeded episodes, and flagged archived, so channel lists leave it out.
  const archivedClipItemResult = await client.query(
    `INSERT INTO item (
       id_text,
       channel_id,
       guid,
       pub_date,
       title,
       item_flag_status_id,
       archived_slimmed_at
     )
     VALUES (
       $1,
       $2,
       $3,
       NOW() - ($4::int * INTERVAL '1 second'),
       $5,
       (SELECT id FROM item_flag_status WHERE status = 'archived' LIMIT 1),
       NOW()
     )
     RETURNING id`,
    [
      E2E_ARCHIVED_CLIP_EPISODE_ID_TEXT,
      podcastChannelId,
      `${E2E_PODCAST_FEED_URL}#archived-clip`,
      18000,
      E2E_ARCHIVED_CLIP_EPISODE_TITLE,
    ]
  );
  const archivedClipItemId = archivedClipItemResult.rows[0].id;
  await client.query(
    `INSERT INTO item_about (item_id, duration, website_link_url)
     VALUES ($1, $2, $3)`,
    [archivedClipItemId, E2E_PODCAST_ITEM_RESUME_DURATION_SECONDS, E2E_ARCHIVED_CLIP_LINK_URL]
  );
  await client.query(
    `INSERT INTO item_description (item_id, value, preview, is_truncated, source_length)
     VALUES ($1, $2, $3, true, $4)`,
    [
      archivedClipItemId,
      E2E_ARCHIVED_CLIP_DESCRIPTION_VALUE,
      E2E_ARCHIVED_CLIP_PREVIEW,
      E2E_ARCHIVED_CLIP_SOURCE_LENGTH,
    ]
  );
  await client.query(
    `INSERT INTO item_image (item_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [archivedClipItemId, E2E_FIXTURE_ITEM_IMAGE_URL]
  );
  const archivedEnclosureResult = await client.query(
    `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
     VALUES ($1, 'audio/mpeg', 0, 24, true)
     RETURNING id`,
    [archivedClipItemId]
  );
  await client.query(
    `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
     VALUES ($1, $2, 'audio/mpeg')`,
    [archivedEnclosureResult.rows[0].id, E2E_PODCAST_RESUME_ENCLOSURE_URL]
  );
  await client.query(
    `INSERT INTO clip (
       id_text,
       account_id,
       item_id,
       start_time,
       end_time,
       title,
       sharable_status_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, 1)`,
    [
      E2E_ARCHIVED_CLIP_ID_TEXT,
      accountId,
      archivedClipItemId,
      E2E_ARCHIVED_CLIP_START_SECONDS,
      E2E_ARCHIVED_CLIP_END_SECONDS,
      E2E_ARCHIVED_CLIP_TITLE,
    ]
  );

  // Subscriptions, so the /podcasts subscribed list has rows to render. The podcast channel's items
  // sit at 0, 1, 2, 3, and 4 hours old and its timestamp lands at ninety minutes, which leaves part
  // of the channel unseen and part of it caught up. The marquee episodes at 6 and 7 hours are caught
  // up, like the episodes older than ninety minutes. The livestream follow is fully caught up.
  await client.query(
    `INSERT INTO account_following_channel (account_id, channel_id, last_seen_at)
     VALUES
       ($1, $2, NOW() - INTERVAL '90 minutes'),
       ($1, $3, NOW())
     ON CONFLICT (account_id, channel_id)
     DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at`,
    [accountId, podcastChannelId, channelId]
  );

  await client.query(
    `INSERT INTO clip (
       id_text,
       account_id,
       item_id,
       start_time,
       end_time,
       title,
       description,
       sharable_status_id
     )
     VALUES
       ($1, $2, $3, $4, $5, 'E2E Clip End Pause', 'Deterministic E2E clip.', 1),
       ('e2eClipNav0001', $2, $3, 15, 20, 'E2E Clip Navigation', 'Second deterministic E2E clip.', 1)`,
    [E2E_CLIP_ID_TEXT, accountId, chapteredItemId, E2E_CLIP_START_SECONDS, E2E_CLIP_END_SECONDS]
  );

  await client.query(
    `INSERT INTO item_soundbite (id_text, item_id, start_time, duration, title)
     VALUES ($1, $2, $3, $4, 'E2E Soundbite End Pause')`,
    [
      E2E_SOUNDBITE_ID_TEXT,
      chapteredItemId,
      E2E_SOUNDBITE_START_SECONDS,
      E2E_SOUNDBITE_DURATION_SECONDS,
    ]
  );

  const chaptersFeedResult = await client.query(
    `INSERT INTO item_chapters_feed (item_id, url, type)
     VALUES ($1, 'https://e2e-seed-podcast.example/chapters.json', 'application/json')
     RETURNING id`,
    [chapteredItemId]
  );
  const chaptersFeedId = chaptersFeedResult.rows[0].id;

  await client.query(`INSERT INTO item_chapters_feed_log (item_chapters_feed_id) VALUES ($1)`, [
    chaptersFeedId,
  ]);

  const chaptersObjectResult = await client.query(
    `INSERT INTO item_chapters_object (item_chapters_feed_id, title)
     VALUES ($1, 'E2E Podcast With Chapters')
     RETURNING id`,
    [chaptersFeedId]
  );
  const chaptersObjectId = chaptersObjectResult.rows[0].id;

  await client.query(
    `INSERT INTO item_chapter (
       id_text,
       item_chapters_object_id,
       data_hash,
       start_time,
       end_time,
       title,
       web_url,
       table_of_contents
     )
     VALUES
       (
         'e2eChapIntro01',
         $1,
         '11111111111111111111111111111111',
         $2,
         $3,
         'Intro',
         $6,
         true
       ),
       (
         'e2eChapTopic01',
         $1,
         '22222222222222222222222222222222',
         $4,
         $5,
         'Topic A',
         $7,
         true
       )`,
    [
      chaptersObjectId,
      E2E_CHAPTER_ONE_START_SECONDS,
      E2E_CHAPTER_ONE_END_SECONDS,
      E2E_CHAPTER_TWO_START_SECONDS,
      E2E_CHAPTER_TWO_END_SECONDS,
      E2E_CHAPTER_ONE_WEB_URL,
      E2E_CHAPTER_TWO_WEB_URL,
    ]
  );

  // Extra TOC chapters after the 60s enclosure so the mobile full-player Chapters pane is tall
  // enough to collapse the player. Intro / Topic A still span the playable file.
  const fillerChapterRows = Array.from({ length: 12 }, (_, index) => {
    const n = String(index + 1).padStart(2, '0');
    const start = 60 + index;
    return `('e2eChapFil${n}', $1, '${'3'.repeat(30)}${n}', ${start}, ${start + 1}, 'Filler ${n}', true)`;
  });
  await client.query(
    `INSERT INTO item_chapter (
       id_text,
       item_chapters_object_id,
       data_hash,
       start_time,
       end_time,
       title,
       table_of_contents
     )
     VALUES ${fillerChapterRows.join(',\n       ')}`,
    [chaptersObjectId]
  );

  await client.query(
    `INSERT INTO queue_resource (
       queue_id,
       list_position,
       playback_position,
       media_file_duration,
       item_id
     )
     VALUES
       ($1, 1, $2, $3, $4),
       ($1, 2, $5, $3, $6)`,
    [
      podcastQueueId,
      E2E_PODCAST_ITEM_RESUME_P_POS_SECONDS,
      E2E_PODCAST_ITEM_RESUME_DURATION_SECONDS,
      resumePositiveItemId,
      E2E_PODCAST_ITEM_RESUME_NEAR_END_P_SECONDS,
      resumeNearEndItemId,
    ]
  );

  console.log(
    `Seeded podcast media-player E2E channel ${E2E_PODCAST_CHANNEL_ID_TEXT} (items ${E2E_PODCAST_ITEM_RESUME_P_POS_ID_TEXT}, ${E2E_PODCAST_ITEM_RESUME_NEAR_END_ID_TEXT}, ${E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT}, ${E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT}, ${E2E_PODCAST_ITEM_LONG_NOTES_ID_TEXT}, ${E2E_ARCHIVED_CLIP_EPISODE_ID_TEXT}, ${E2E_PODCAST_ITEM_MARQUEE_TITLE_ID_TEXT}, ${E2E_PODCAST_ITEM_MARQUEE_CHAPTER_ID_TEXT})`
  );

  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_MUSIC_FEED_PI_ID,
    E2E_MUSIC_FEED_URL,
  ]);

  const musicFeedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_MUSIC_FEED_URL, E2E_MUSIC_FEED_PI_ID]
  );
  const musicFeedId = musicFeedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [musicFeedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [musicFeedId]
  );

  const musicChannelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title, podcast_guid)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'music' LIMIT 1),
       'E2E Music Album',
       $3
     )
     RETURNING id`,
    [E2E_MUSIC_ALBUM_ID_TEXT, musicFeedId, E2E_MUSIC_ALBUM_PODCAST_GUID]
  );
  const musicChannelId = musicChannelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [musicChannelId]);
  await insertSeedChannelDescription(
    client,
    musicChannelId,
    'E2E seeded album for deterministic media-player music tests.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [musicChannelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );
  // Music queue is intentionally is_active_queue=false at seed time. The
  // podcast queue stays active on QueueController mount; clicking play on a
  // music track in the spec flips the music queue to active via the
  // updateNowPlaying call inside useMediaPlayerResourceUpdate. This keeps
  // the music spec from auto-loading a queued track before the user clicks
  // play, while still letting handleEnded find the music queue when the
  // spec drives track-1 to its end.
  await deleteE2eQueueByIdText(client, E2E_MUSIC_QUEUE_ID_TEXT);

  const musicQueueResult = await client.query(
    `INSERT INTO queue (id_text, account_id, medium_id, is_active_queue)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'music' LIMIT 1),
       false
     )
     RETURNING id`,
    [E2E_MUSIC_QUEUE_ID_TEXT, accountId]
  );
  const musicQueueId = musicQueueResult.rows[0].id;

  // Reduce to a single seasoned helper for music tracks so both rows stay
  // identical except for their id_text, title, enclosure URL, and pub_date.
  // pub_date is parameterized because the season-forward auto-queue API
  // (`/item/queue/season/:idText?direction=forward`) returns sibling items
  // with pub_date < current when neither row has a season number, so the
  // "next" track for auto-queue must have an *earlier* pub_date than the
  // playing track.
  async function insertMusicTrack({ idText, guidSlug, title, enclosureUrl, pubDateOffsetSeconds }) {
    const itemResult = await client.query(
      `INSERT INTO item (
         id_text,
         channel_id,
         guid,
         pub_date,
         title,
         item_flag_status_id
       )
       VALUES ($1, $2, $3, NOW() - ($5::int * INTERVAL '1 second'), $4, 1)
       RETURNING id`,
      [idText, musicChannelId, `${E2E_MUSIC_FEED_URL}#${guidSlug}`, title, pubDateOffsetSeconds]
    );
    const itemId = itemResult.rows[0].id;

    await client.query(
      `INSERT INTO item_about (item_id, duration)
       VALUES ($1, $2)`,
      [itemId, E2E_MUSIC_TRACK_DURATION_SECONDS]
    );
    await insertSeedItemDescription(client, itemId, `${title} deterministic E2E music fixture.`);
    await client.query(
      `INSERT INTO item_image (item_id, url, image_width_size)
       VALUES ($1, $2, 1400)`,
      [itemId, E2E_FIXTURE_ITEM_IMAGE_URL]
    );

    const enclosureResult = await client.query(
      `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
       VALUES ($1, 'audio/mpeg', 0, 24, true)
       RETURNING id`,
      [itemId]
    );
    const enclosureId = enclosureResult.rows[0].id;

    await client.query(
      `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
       VALUES ($1, $2, 'audio/mpeg')`,
      [enclosureId, enclosureUrl]
    );

    return itemId;
  }

  const musicTrackOneItemId = await insertMusicTrack({
    idText: E2E_MUSIC_TRACK_ONE_ID_TEXT,
    guidSlug: 'track-one',
    title: 'E2E Music Track One',
    enclosureUrl: E2E_MUSIC_TRACK_ONE_ENCLOSURE_URL,
    pubDateOffsetSeconds: 0,
  });
  const musicTrackTwoItemId = await insertMusicTrack({
    idText: E2E_MUSIC_TRACK_TWO_ID_TEXT,
    guidSlug: 'track-two',
    title: 'E2E Music Track Two',
    enclosureUrl: E2E_MUSIC_TRACK_TWO_ENCLOSURE_URL,
    pubDateOffsetSeconds: 60,
  });
  await insertSeedItemPopularity(client, musicTrackOneItemId);

  // Music queue rows. Track-1 sits upcoming with playback_position=7 so the
  // abridged index surfaces a stored position the music seek-to-0 rule must
  // ignore. Track-2 sits further upcoming with playback_position=0 so when
  // the spec drives track-1 to its end, the manual-queue branch loads
  // track-2 next.
  await client.query(
    `INSERT INTO queue_resource (
       queue_id,
       list_position,
       playback_position,
       media_file_duration,
       item_id
     )
     VALUES
       ($1, 1, $2, $3, $4),
       ($1, 2, 0, $3, $5)`,
    [
      musicQueueId,
      E2E_MUSIC_TRACK_ONE_P_SECONDS,
      E2E_MUSIC_TRACK_DURATION_SECONDS,
      musicTrackOneItemId,
      musicTrackTwoItemId,
    ]
  );

  console.log(
    `Seeded music media-player E2E channel ${E2E_MUSIC_ALBUM_ID_TEXT} (queue ${E2E_MUSIC_QUEUE_ID_TEXT}; tracks ${E2E_MUSIC_TRACK_ONE_ID_TEXT}, ${E2E_MUSIC_TRACK_TWO_ID_TEXT})`
  );

  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_MUSIC_ARTIST_FEED_PI_ID,
    E2E_MUSIC_ARTIST_FEED_URL,
  ]);

  const musicArtistFeedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_MUSIC_ARTIST_FEED_URL, E2E_MUSIC_ARTIST_FEED_PI_ID]
  );
  const musicArtistFeedId = musicArtistFeedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [musicArtistFeedId]);
  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [musicArtistFeedId]
  );

  const musicArtistChannelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title, podcast_guid)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'publisher-music' LIMIT 1),
       'E2E Music Artist',
       $3
     )
     RETURNING id`,
    [E2E_MUSIC_CHANNEL_ID_TEXT, musicArtistFeedId, E2E_MUSIC_ARTIST_PODCAST_GUID]
  );
  const musicArtistChannelId = musicArtistChannelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [musicArtistChannelId]);
  await insertSeedChannelDescription(
    client,
    musicArtistChannelId,
    'E2E seeded artist for deterministic album and track remote items.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [musicArtistChannelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );

  const musicTrackOneGuid = `${E2E_MUSIC_FEED_URL}#track-one`;
  const musicTrackTwoGuid = `${E2E_MUSIC_FEED_URL}#track-two`;

  await client.query(
    `INSERT INTO channel_remote_item (channel_id, feed_guid, feed_url, item_guid, title, medium_id)
     VALUES
       (
         $1,
         $2,
         $3,
         NULL,
         'E2E Music Album',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $2,
         $3,
         $4,
         'E2E Music Track One',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $2,
         $3,
         $5,
         'E2E Music Track Two',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       )`,
    [
      musicArtistChannelId,
      E2E_MUSIC_ALBUM_PODCAST_GUID,
      E2E_MUSIC_FEED_URL,
      musicTrackOneGuid,
      musicTrackTwoGuid,
    ]
  );

  const musicAlbumPublisherResult = await client.query(
    `INSERT INTO channel_publisher (channel_id) VALUES ($1) RETURNING id`,
    [musicChannelId]
  );
  const musicAlbumPublisherId = musicAlbumPublisherResult.rows[0].id;

  await client.query(
    `INSERT INTO channel_publisher_remote_item (
       channel_publisher_id,
       feed_guid,
       feed_url,
       item_guid,
       title,
       medium_id
     )
     VALUES (
       $1,
       $2,
       $3,
       NULL,
       'E2E Music Artist',
       (SELECT id FROM medium WHERE value = 'publisher-music' LIMIT 1)
     )`,
    [musicAlbumPublisherId, E2E_MUSIC_ARTIST_PODCAST_GUID, E2E_MUSIC_ARTIST_FEED_URL]
  );

  await client.query(
    `INSERT INTO channel_verified_publisher (
       channel_id,
       publisher_channel_id,
       item_id,
       claim_position
     )
     VALUES ($1, $2, NULL, 0)`,
    [musicChannelId, musicArtistChannelId]
  );

  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_MUSIC_ALBUM_UNCLAIMED_FEED_PI_ID,
    E2E_MUSIC_ALBUM_UNCLAIMED_FEED_URL,
  ]);

  const unclaimedAlbumFeedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_MUSIC_ALBUM_UNCLAIMED_FEED_URL, E2E_MUSIC_ALBUM_UNCLAIMED_FEED_PI_ID]
  );
  const unclaimedAlbumFeedId = unclaimedAlbumFeedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [unclaimedAlbumFeedId]);
  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [unclaimedAlbumFeedId]
  );

  const unclaimedAlbumChannelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title, podcast_guid)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'music' LIMIT 1),
       $3,
       $4
     )
     RETURNING id`,
    [
      E2E_MUSIC_ALBUM_UNCLAIMED_ID_TEXT,
      unclaimedAlbumFeedId,
      E2E_MUSIC_ALBUM_UNCLAIMED_TITLE,
      E2E_MUSIC_ALBUM_UNCLAIMED_PODCAST_GUID,
    ]
  );
  const unclaimedAlbumChannelId = unclaimedAlbumChannelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [
    unclaimedAlbumChannelId,
  ]);
  await insertSeedChannelDescription(
    client,
    unclaimedAlbumChannelId,
    'E2E seeded album the artist lists that does not name the artist back.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [unclaimedAlbumChannelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );

  await client.query(
    `INSERT INTO channel_remote_item (channel_id, feed_guid, feed_url, item_guid, title, medium_id)
     VALUES
       (
         $1,
         $2,
         $3,
         NULL,
         $4,
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $5,
         $6,
         NULL,
         'E2E Not Yet Added Album',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $7,
         NULL,
         NULL,
         'E2E Unknown Album',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       )`,
    [
      musicArtistChannelId,
      E2E_MUSIC_ALBUM_UNCLAIMED_PODCAST_GUID,
      E2E_MUSIC_ALBUM_UNCLAIMED_FEED_URL,
      E2E_MUSIC_ALBUM_UNCLAIMED_TITLE,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_GUID,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_FEED_URL,
      E2E_ARTIST_UNKNOWN_ALBUM_PODCAST_GUID,
    ]
  );

  await client.query(
    `DELETE FROM remote_channel_stub
     WHERE index_provider = 'podcast_index' AND provider_feed_id = $1`,
    [String(E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_INDEX_ID)]
  );
  const notYetAddedAlbumStubResult = await client.query(
    `INSERT INTO remote_channel_stub (
       index_provider,
       provider_feed_id,
       feed_guid,
       feed_url,
       title,
       author,
       image_url,
       medium_id
     )
     VALUES (
       'podcast_index',
       $1,
       $2,
       $3,
       $4,
       'E2E Music Artist',
       $5,
       (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
     )
     RETURNING id`,
    [
      String(E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_INDEX_ID),
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_GUID.toLowerCase(),
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_FEED_URL,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_TITLE,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_IMAGE_URL,
    ]
  );
  const notYetAddedAlbumStubId = notYetAddedAlbumStubResult.rows[0].id;
  await client.query(
    `INSERT INTO remote_channel_stub_alias (remote_channel_stub_id, key_kind, key_value)
     VALUES ($1, 'feed_guid', $2), ($1, 'feed_url', $3)
     ON CONFLICT (key_kind, key_value)
     DO UPDATE SET remote_channel_stub_id = EXCLUDED.remote_channel_stub_id`,
    [
      notYetAddedAlbumStubId,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_GUID.toLowerCase(),
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_FEED_URL,
    ]
  );

  console.log(
    `Seeded music artist E2E channel ${E2E_MUSIC_CHANNEL_ID_TEXT} (verified album link to ${E2E_MUSIC_ALBUM_ID_TEXT}; tracks ${E2E_MUSIC_TRACK_ONE_ID_TEXT}, ${E2E_MUSIC_TRACK_TWO_ID_TEXT}; also lists ${E2E_MUSIC_ALBUM_UNCLAIMED_TITLE}, E2E Not Yet Added Album, E2E Unknown Album)`
  );

  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_DIRECTORY_ARTIST_FEED_PI_ID,
    E2E_DIRECTORY_ARTIST_FEED_URL,
  ]);

  const directoryArtistFeedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_DIRECTORY_ARTIST_FEED_URL, E2E_DIRECTORY_ARTIST_FEED_PI_ID]
  );
  const directoryArtistFeedId = directoryArtistFeedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [directoryArtistFeedId]);
  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [directoryArtistFeedId]
  );

  const directoryArtistChannelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'publisher-music' LIMIT 1),
       $3
     )
     RETURNING id`,
    [E2E_DIRECTORY_ARTIST_ID_TEXT, directoryArtistFeedId, E2E_DIRECTORY_ARTIST_TITLE]
  );
  const directoryArtistChannelId = directoryArtistChannelResult.rows[0].id;

  await client.query(
    `INSERT INTO channel_about (channel_id, last_pub_date)
     VALUES ($1, $2)`,
    [directoryArtistChannelId, E2E_DIRECTORY_ARTIST_LAST_PUB_DATE_ISO]
  );
  await insertSeedChannelPopularity(client, directoryArtistChannelId);
  await insertSeedChannelDescription(
    client,
    directoryArtistChannelId,
    'E2E seeded publisher-music artist for directory last-pub-date rows.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [directoryArtistChannelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );

  console.log(
    `Seeded directory artist E2E channel ${E2E_DIRECTORY_ARTIST_ID_TEXT} (last_pub_date ${E2E_DIRECTORY_ARTIST_LAST_PUB_DATE_ISO})`
  );

  // Add-by-RSS resources live in the podcast queue at upcoming
  // list_position values (above the seeded items at 1, 2 but well
  // under the NUMERIC(22, 21) `list_position` domain ceiling of 10)
  // so they do not auto-load on QueueController mount; the resume
  // spec promotes the relevant resource to now-playing per-test via the
  // queue item-add-by-rss/now-playing API for deterministic state
  // regardless of run order. The full `add_by_rss_resource_data` payload
  // (including `bundle`) lets the in-app loader reconstruct the index
  // item without IndexedDB. Spec mirrors these builders inline in
  // apps/web/e2e/media-player-addbyrss-resume.spec.ts so the API call
  // reproduces the same hash.
  function buildAddByRssBundleSeed({ guid, title, enclosureUrl }) {
    return {
      item: { title, guid },
      about: { duration: E2E_ADD_BY_RSS_ITEM_DURATION_SECONDS },
      images: [{ url: E2E_ADD_BY_RSS_ITEM_IMAGE_URL, image_width_size: 1400 }],
      description: { value: `${title} deterministic E2E add-by-RSS fixture.` },
      enclosures: [
        {
          item_enclosure: {
            type: 'audio/mpeg',
            length: 0,
            bitrate: 24,
            item_enclosure_default: true,
          },
          item_enclosure_integrity: null,
          item_enclosure_sources: [{ uri: enclosureUrl, content_type: 'audio/mpeg' }],
        },
      ],
    };
  }

  function buildAddByRssResourceDataSeed({ feedUrl, itemIdText, guid, title, enclosureUrl }) {
    return {
      ...(feedUrl ? { feed_url: feedUrl } : {}),
      channel_id_text: E2E_ADD_BY_RSS_CHANNEL_ID_TEXT,
      guid,
      title,
      pub_date: E2E_ADD_BY_RSS_PUB_DATE_ISO,
      id_text: itemIdText,
      medium_id: 1,
      channel_title: E2E_ADD_BY_RSS_CHANNEL_TITLE,
      channel_image_url: E2E_ADD_BY_RSS_CHANNEL_IMAGE_URL,
      channel_images: [{ url: E2E_ADD_BY_RSS_CHANNEL_IMAGE_URL, image_width_size: null }],
      item_images: [{ url: E2E_ADD_BY_RSS_ITEM_IMAGE_URL, image_width_size: 1400 }],
      enclosure_url: enclosureUrl,
      duration: E2E_ADD_BY_RSS_ITEM_DURATION_SECONDS,
      bundle: buildAddByRssBundleSeed({ guid, title, enclosureUrl }),
    };
  }

  // Mirror of packages/helpers/src/lib/addByRSSHash.ts (getAddByRSSHashId) for
  // seeded guids, which are never empty or device-local: `{feed_url, guid}` when
  // the row has a canonical `feed_url`, otherwise `{channel_id_text, guid}`.
  function computeAddByRssHashSeed({ feedUrl, channelIdText, guid }) {
    const minimal = feedUrl
      ? { feed_url: feedUrl, guid }
      : { channel_id_text: channelIdText, guid };
    return crypto.createHash('md5').update(JSON.stringify(minimal)).digest('hex');
  }

  const withPositionResourceData = buildAddByRssResourceDataSeed({
    feedUrl: E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL,
    itemIdText: E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_ID_TEXT,
    guid: E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_GUID,
    title: 'E2E Add-by-RSS With Position',
    enclosureUrl: E2E_ADDBYRSS_WITH_POSITION_ENCLOSURE_URL,
  });
  const freshResourceData = buildAddByRssResourceDataSeed({
    itemIdText: E2E_ADD_BY_RSS_RESOURCE_FRESH_ID_TEXT,
    guid: E2E_ADD_BY_RSS_RESOURCE_FRESH_GUID,
    title: 'E2E Add-by-RSS Fresh',
    enclosureUrl: E2E_ADDBYRSS_FRESH_ENCLOSURE_URL,
  });

  const withPositionHash = computeAddByRssHashSeed({
    feedUrl: E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL,
    guid: E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_GUID,
  });
  const freshHash = computeAddByRssHashSeed({
    channelIdText: E2E_ADD_BY_RSS_CHANNEL_ID_TEXT,
    guid: E2E_ADD_BY_RSS_RESOURCE_FRESH_GUID,
  });

  await client.query(
    `INSERT INTO queue_resource (
       queue_id,
       list_position,
       playback_position,
       media_file_duration,
       add_by_rss_hash_id,
       add_by_rss_resource_data
     )
     VALUES
       ($1, 3, $2, $3, $4, $5::jsonb),
       ($1, 4, 0, $3, $6, $7::jsonb)`,
    [
      podcastQueueId,
      E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_SECONDS,
      E2E_ADD_BY_RSS_ITEM_DURATION_SECONDS,
      withPositionHash,
      JSON.stringify(withPositionResourceData),
      freshHash,
      JSON.stringify(freshResourceData),
    ]
  );

  console.log(
    `Seeded add-by-RSS media-player E2E resources (${E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_ID_TEXT} at list_position 3 with playback_position=${E2E_ADD_BY_RSS_RESOURCE_WITH_POSITION_SECONDS}, ${E2E_ADD_BY_RSS_RESOURCE_FRESH_ID_TEXT} at list_position 4 with playback_position=0)`
  );

  // The account follows the test-assets feed from another device's point of view: a follow row
  // with a real title and artwork, and nothing parsed on this device. Title and image match the
  // committed feed (and the mobile E2E parse fixture in accountAddByRSSParse.ts).
  await client.query(
    `INSERT INTO account_following_add_by_rss_channel (account_id, feed_url, title, image_url)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (account_id, feed_url) DO NOTHING`,
    [
      accountId,
      E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL,
      E2E_ADD_BY_RSS_TEST_ASSETS_FEED_TITLE,
      E2E_ADD_BY_RSS_TEST_ASSETS_FEED_IMAGE_URL,
    ]
  );
  console.log(`Seeded add-by-RSS follow on ${E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL}`);

  // Standalone video-medium channel + item for the mobile video mini->full transition E2E.
  // Deliberately NOT added to any queue and NOT reachable from
  // web search/home assertions, so existing web media-player specs are unaffected. The mobile app
  // reaches it via an EXPO_PUBLIC_MOBILE_E2E-gated affordance that calls playItemById on this item.
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_VIDEO_FEED_PI_ID,
    E2E_VIDEO_FEED_URL,
  ]);

  const videoFeedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_VIDEO_FEED_URL, E2E_VIDEO_FEED_PI_ID]
  );
  const videoFeedId = videoFeedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [videoFeedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [videoFeedId]
  );

  const videoChannelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'video' LIMIT 1),
       $3
     )
     RETURNING id`,
    [E2E_VIDEO_CHANNEL_ID_TEXT, videoFeedId, E2E_VIDEO_CHANNEL_TITLE]
  );
  const videoChannelId = videoChannelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [videoChannelId]);
  await insertSeedChannelDescription(
    client,
    videoChannelId,
    'E2E seeded video-medium channel for the mobile video-transition spike.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [videoChannelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );

  const videoItemResult = await client.query(
    `INSERT INTO item (
       id_text,
       channel_id,
       guid,
       pub_date,
       title,
       item_flag_status_id
     )
     VALUES ($1, $2, $3, NOW(), 'E2E Video Transition Episode', 1)
     RETURNING id`,
    [E2E_VIDEO_ITEM_ID_TEXT, videoChannelId, `${E2E_VIDEO_FEED_URL}#video-transition`]
  );
  const videoItemId = videoItemResult.rows[0].id;

  await client.query(`INSERT INTO item_about (item_id, duration) VALUES ($1, $2)`, [
    videoItemId,
    E2E_VIDEO_ITEM_DURATION_SECONDS,
  ]);
  await insertSeedItemDescription(
    client,
    videoItemId,
    'E2E Video Transition Episode deterministic video fixture.'
  );
  await client.query(
    `INSERT INTO item_image (item_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [videoItemId, E2E_FIXTURE_ITEM_IMAGE_URL]
  );

  const videoEnclosureResult = await client.query(
    `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
     VALUES ($1, 'video/mp4', 0, 0, true)
     RETURNING id`,
    [videoItemId]
  );
  const videoEnclosureId = videoEnclosureResult.rows[0].id;

  await client.query(
    `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
     VALUES ($1, $2, 'video/mp4')`,
    [videoEnclosureId, E2E_VIDEO_SHORT_ENCLOSURE_URL]
  );

  console.log(
    `Seeded video-medium E2E channel ${E2E_VIDEO_CHANNEL_ID_TEXT} (item ${E2E_VIDEO_ITEM_ID_TEXT}, enclosure ${E2E_VIDEO_SHORT_ENCLOSURE_URL})`
  );

  await seedLiveAvFixtures(client);
  await seedHlsVodFixture(client);
  await seedBoostChannelFixture(client);
  await seedBoostNodeChannelFixture(client);
  await seedBoostPayPalChannelFixture(client);

  await seedEmbedFixtures(client, { accountId });
}

/**
 * Unsubscribed podcast and music list. Their remote rows mix a parsed feed, the Not Yet
 * Added album stub and its track, and a feed the index does not know.
 */
async function seedRemoteStubListFixtures(client) {
  const notYetAddedStubResult = await client.query(
    `SELECT id FROM remote_channel_stub
     WHERE index_provider = 'podcast_index' AND provider_feed_id = $1`,
    [String(E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_INDEX_ID)]
  );
  const notYetAddedChannelStub = notYetAddedStubResult.rows[0];
  if (notYetAddedChannelStub === undefined) {
    throw new Error('Remote stub list fixtures need the Not Yet Added album stub');
  }

  await client.query(
    `INSERT INTO remote_item_stub (
       remote_channel_stub_id,
       item_guid,
       provider_item_id,
       title,
       image_url,
       pub_date,
       duration_seconds
     )
     VALUES ($1, $2, $3, $4, NULL, '2026-01-15T00:00:00Z', 180)`,
    [
      notYetAddedChannelStub.id,
      E2E_ARTIST_NOT_YET_ADDED_TRACK_GUID,
      E2E_ARTIST_NOT_YET_ADDED_TRACK_PROVIDER_ITEM_ID,
      E2E_ARTIST_NOT_YET_ADDED_TRACK_TITLE,
    ]
  );

  async function insertListedChannel({
    podcastIndexId,
    feedUrl,
    idText,
    title,
    podcastGuid,
    mediumValue,
    description,
  }) {
    await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
      podcastIndexId,
      feedUrl,
    ]);

    const feedResult = await client.query(
      `INSERT INTO feed (url, podcast_index_id)
       VALUES ($1, $2)
       RETURNING id`,
      [feedUrl, podcastIndexId]
    );
    const feedId = feedResult.rows[0].id;

    await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);
    await client.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, true, true)`,
      [feedId]
    );

    const channelResult = await client.query(
      `INSERT INTO channel (id_text, feed_id, medium_id, title, podcast_guid)
       VALUES (
         $1,
         $2,
         (SELECT id FROM medium WHERE value = $3 LIMIT 1),
         $4,
         $5
       )
       RETURNING id`,
      [idText, feedId, mediumValue, title, podcastGuid]
    );
    const channelId = channelResult.rows[0].id;

    await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
    await insertSeedChannelDescription(client, channelId, description);
    await client.query(
      `INSERT INTO channel_image (channel_id, url, image_width_size)
       VALUES ($1, $2, 1400)`,
      [channelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
    );

    return channelId;
  }

  const podrollChannelId = await insertListedChannel({
    podcastIndexId: E2E_PODROLL_PODCAST_FEED_PI_ID,
    feedUrl: E2E_PODROLL_PODCAST_FEED_URL,
    idText: E2E_PODROLL_PODCAST_ID_TEXT,
    title: E2E_PODROLL_PODCAST_TITLE,
    podcastGuid: E2E_PODROLL_PODCAST_GUID,
    mediumValue: 'podcast',
    description: 'E2E seeded podcast whose podroll lists parsed, stub, and unknown feeds.',
  });

  const podrollResult = await client.query(
    `INSERT INTO channel_podroll (channel_id) VALUES ($1) RETURNING id`,
    [podrollChannelId]
  );
  const podrollId = podrollResult.rows[0].id;

  await client.query(
    `INSERT INTO channel_podroll_remote_item (
       channel_podroll_id,
       feed_guid,
       feed_url,
       item_guid,
       title,
       medium_id
     )
     VALUES
       (
         $1,
         $2,
         $3,
         NULL,
         'E2E Music Album',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $4,
         $5,
         NULL,
         'E2E Not Yet Added Album',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $4,
         $5,
         $6,
         $7,
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $8,
         NULL,
         NULL,
         'E2E Unknown Album',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       )`,
    [
      podrollId,
      E2E_MUSIC_ALBUM_PODCAST_GUID,
      E2E_MUSIC_FEED_URL,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_GUID,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_FEED_URL,
      E2E_ARTIST_NOT_YET_ADDED_TRACK_GUID,
      E2E_ARTIST_NOT_YET_ADDED_TRACK_TITLE,
      E2E_ARTIST_UNKNOWN_ALBUM_PODCAST_GUID,
    ]
  );

  const remoteListChannelId = await insertListedChannel({
    podcastIndexId: E2E_REMOTE_LIST_FEED_PI_ID,
    feedUrl: E2E_REMOTE_LIST_FEED_URL,
    idText: E2E_REMOTE_LIST_ID_TEXT,
    title: E2E_REMOTE_LIST_TITLE,
    podcastGuid: E2E_REMOTE_LIST_PODCAST_GUID,
    mediumValue: 'musicL',
    description:
      'E2E seeded music list whose remote items point at parsed, stub, and unknown tracks.',
  });

  const musicTrackOneGuid = `${E2E_MUSIC_FEED_URL}#track-one`;

  await client.query(
    `INSERT INTO channel_remote_item (channel_id, feed_guid, feed_url, item_guid, title, medium_id)
     VALUES
       (
         $1,
         $2,
         $3,
         $4,
         'E2E Music Track One',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $5,
         $6,
         $7,
         $8,
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       ),
       (
         $1,
         $9,
         NULL,
         $10,
         'E2E Unknown Track',
         (SELECT id FROM medium WHERE value = 'music' LIMIT 1)
       )`,
    [
      remoteListChannelId,
      E2E_MUSIC_ALBUM_PODCAST_GUID,
      E2E_MUSIC_FEED_URL,
      musicTrackOneGuid,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_PODCAST_GUID,
      E2E_ARTIST_NOT_YET_ADDED_ALBUM_FEED_URL,
      E2E_ARTIST_NOT_YET_ADDED_TRACK_GUID,
      E2E_ARTIST_NOT_YET_ADDED_TRACK_TITLE,
      E2E_ARTIST_UNKNOWN_ALBUM_PODCAST_GUID,
      E2E_UNKNOWN_TRACK_GUID,
    ]
  );

  console.log(
    `Seeded remote stub list E2E channels ${E2E_PODROLL_PODCAST_ID_TEXT} (podroll) and ${E2E_REMOTE_LIST_ID_TEXT} (remote items)`
  );
}

/**
 * Unsubscribed podcast item whose only enclosure is the VOD HLS playlist on :2111.
 * Web and mobile playback specs open it by id. It is not added to a queue.
 */
async function seedHlsVodFixture(client) {
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_HLS_FEED_PI_ID,
    E2E_HLS_FEED_URL,
  ]);

  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_HLS_FEED_URL, E2E_HLS_FEED_PI_ID]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       $3
     )
     RETURNING id`,
    [E2E_HLS_CHANNEL_ID_TEXT, feedId, E2E_HLS_CHANNEL_TITLE]
  );
  const channelId = channelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
  await insertSeedChannelDescription(
    client,
    channelId,
    'E2E seeded podcast channel for non-live HLS playback.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [channelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );

  const itemResult = await client.query(
    `INSERT INTO item (
       id_text,
       channel_id,
       guid,
       pub_date,
       title,
       item_flag_status_id
     )
     VALUES ($1, $2, $3, NOW(), $4, 1)
     RETURNING id`,
    [E2E_HLS_VOD_ITEM_ID_TEXT, channelId, `${E2E_HLS_FEED_URL}#hls-vod`, E2E_HLS_VOD_ITEM_TITLE]
  );
  const itemId = itemResult.rows[0].id;

  await client.query(`INSERT INTO item_about (item_id, duration) VALUES ($1, $2)`, [
    itemId,
    E2E_HLS_VOD_DURATION_SECONDS,
  ]);
  await insertSeedItemDescription(
    client,
    itemId,
    'E2E HLS VOD episode. Deterministic HLS playlist fixture.'
  );
  await client.query(
    `INSERT INTO item_image (item_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [itemId, E2E_FIXTURE_ITEM_IMAGE_URL]
  );

  const enclosureResult = await client.query(
    `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
     VALUES ($1, 'audio/mpeg', 0, 32, true)
     RETURNING id`,
    [itemId]
  );
  const enclosureId = enclosureResult.rows[0].id;

  await client.query(
    `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
     VALUES ($1, $2, 'audio/mpeg')`,
    [enclosureId, E2E_HLS_VOD_ENCLOSURE_URL]
  );

  console.log(
    `Seeded HLS VOD E2E channel ${E2E_HLS_CHANNEL_ID_TEXT} (item ${E2E_HLS_VOD_ITEM_ID_TEXT}, enclosure ${E2E_HLS_VOD_ENCLOSURE_URL})`
  );
}

async function seedBoostChannelFixture(client) {
  await client.query(
    `DELETE FROM channel_value_recipient
     WHERE channel_value_id IN (
       SELECT id FROM channel_value
       WHERE channel_id IN (SELECT id FROM channel WHERE id_text = $1)
     )`,
    [E2E_BOOST_CHANNEL_ID_TEXT]
  );
  await client.query(
    `DELETE FROM channel_value
     WHERE channel_id IN (SELECT id FROM channel WHERE id_text = $1)`,
    [E2E_BOOST_CHANNEL_ID_TEXT]
  );
  await client.query(
    `DELETE FROM channel_meta_boost
     WHERE channel_id IN (SELECT id FROM channel WHERE id_text = $1)`,
    [E2E_BOOST_CHANNEL_ID_TEXT]
  );
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1`, [E2E_BOOST_FEED_PI_ID]);

  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    ['https://e2e-seed-boost.example/podcast.xml', E2E_BOOST_FEED_PI_ID]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       'E2E Boost Channel'
     )
     RETURNING id`,
    [E2E_BOOST_CHANNEL_ID_TEXT, feedId]
  );
  const channelId = channelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);

  await insertSeedChannelDescription(client, channelId, 'E2E seeded channel for the boost form.');

  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, 'https://e2e-seed-boost.example/channel-art.png', 1400)`,
    [channelId]
  );

  await client.query(
    `INSERT INTO channel_meta_boost (channel_id, standard, node)
     VALUES ($1, 'mbrss-v1', 'https://metaboost.example/v1/standard/mbrss-v1/boost/e2eBst/')`,
    [channelId]
  );

  const channelValueResult = await client.query(
    `INSERT INTO channel_value (channel_id, type, method, suggested)
     VALUES ($1, 'lightning', 'keysend', NULL)
     RETURNING id`,
    [channelId]
  );
  const channelValueId = channelValueResult.rows[0].id;

  await client.query(
    `INSERT INTO channel_value_recipient (channel_value_id, type, address, split, name, fee)
     VALUES ($1, 'lnaddress', 'boost@example.com', 60, 'Show', false)`,
    [channelValueId]
  );
  await client.query(
    `INSERT INTO channel_value_recipient (channel_value_id, type, address, split, name, fee)
     VALUES ($1, 'node', $2, 40, 'Host', false)`,
    [channelValueId, '02e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2']
  );

  console.log(`Seeded boost E2E channel ${E2E_BOOST_CHANNEL_ID_TEXT}`);
}

async function seedBoostRecipientChannelFixture(client, fixture) {
  await client.query(
    `DELETE FROM channel_value_recipient
     WHERE channel_value_id IN (
       SELECT id FROM channel_value
       WHERE channel_id IN (SELECT id FROM channel WHERE id_text = $1)
     )`,
    [fixture.channelIdText]
  );
  await client.query(
    `DELETE FROM channel_value
     WHERE channel_id IN (SELECT id FROM channel WHERE id_text = $1)`,
    [fixture.channelIdText]
  );
  await client.query(
    `DELETE FROM channel_meta_boost
     WHERE channel_id IN (SELECT id FROM channel WHERE id_text = $1)`,
    [fixture.channelIdText]
  );
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    fixture.feedPiId,
    fixture.feedUrl,
  ]);

  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [fixture.feedUrl, fixture.feedPiId]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       $3
     )
     RETURNING id`,
    [fixture.channelIdText, feedId, fixture.title]
  );
  const channelId = channelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);

  await insertSeedChannelDescription(client, channelId, fixture.description);

  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [channelId, fixture.imageUrl]
  );

  const channelValueResult = await client.query(
    `INSERT INTO channel_value (channel_id, type, method, suggested)
     VALUES ($1, $2, $3, NULL)
     RETURNING id`,
    [channelId, fixture.valueType, fixture.valueMethod]
  );
  const channelValueId = channelValueResult.rows[0].id;

  const extraRecipients = Array.isArray(fixture.extraRecipients) ? fixture.extraRecipients : [];
  const primarySplit = extraRecipients.length > 0 ? 50 : 100;
  await client.query(
    `INSERT INTO channel_value_recipient (channel_value_id, type, address, split, name, fee)
     VALUES ($1, $2, $3, $4, 'Host', false)`,
    [channelValueId, fixture.recipientType, fixture.recipientAddress, primarySplit]
  );
  for (const extra of extraRecipients) {
    await client.query(
      `INSERT INTO channel_value_recipient (channel_value_id, type, address, split, name, fee)
       VALUES ($1, $2, $3, $4, $5, false)`,
      [channelValueId, extra.type, extra.address, extra.split, extra.name]
    );
  }

  console.log(`Seeded boost E2E channel ${fixture.channelIdText}`);
}

async function seedBoostEpisodeChannelFixture(client, accountId) {
  await client.query(`DELETE FROM clip WHERE id_text = $1`, [E2E_BOOST_EPISODE_CLIP_ID_TEXT]);
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_BOOST_EPISODE_FEED_PI_ID,
    E2E_BOOST_EPISODE_FEED_URL,
  ]);

  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_BOOST_EPISODE_FEED_URL, E2E_BOOST_EPISODE_FEED_PI_ID]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title, podcast_guid)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       $3,
       $4
     )
     RETURNING id`,
    [
      E2E_BOOST_EPISODE_CHANNEL_ID_TEXT,
      feedId,
      E2E_BOOST_EPISODE_CHANNEL_TITLE,
      E2E_BOOST_EPISODE_PODCAST_GUID,
    ]
  );
  const channelId = channelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);

  await client.query(
    `INSERT INTO channel_meta_boost (channel_id, standard, node)
     VALUES ($1, 'mbrss-v1', $2)`,
    [channelId, E2E_BOOST_EPISODE_METABOOST_NODE]
  );

  const channelValueResult = await client.query(
    `INSERT INTO channel_value (channel_id, type, method, suggested)
     VALUES ($1, 'lightning', 'keysend', NULL)
     RETURNING id`,
    [channelId]
  );
  await client.query(
    `INSERT INTO channel_value_recipient (channel_value_id, type, address, split, name, fee)
     VALUES ($1, 'node', $2, 100, 'E2E Boost Host', false)`,
    [channelValueResult.rows[0].id, E2E_ITEM_VALUE_RECIPIENT_ADDRESS]
  );

  const itemResult = await client.query(
    `INSERT INTO item (
       id_text,
       channel_id,
       guid,
       pub_date,
       title,
       item_flag_status_id
     )
     VALUES ($1, $2, $3, NOW(), $4, 1)
     RETURNING id`,
    [
      E2E_BOOST_EPISODE_ITEM_ID_TEXT,
      channelId,
      `${E2E_BOOST_EPISODE_FEED_URL}#episode`,
      E2E_BOOST_EPISODE_ITEM_TITLE,
    ]
  );
  const itemId = itemResult.rows[0].id;

  await client.query(
    `INSERT INTO item_about (item_id, duration)
     VALUES ($1, $2)`,
    [itemId, E2E_PODCAST_ITEM_RESUME_DURATION_SECONDS]
  );
  await insertSeedItemDescription(
    client,
    itemId,
    `${E2E_BOOST_EPISODE_ITEM_TITLE} deterministic E2E boost fixture.`
  );
  await client.query(
    `INSERT INTO item_image (item_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [itemId, E2E_FIXTURE_ITEM_IMAGE_URL]
  );

  const enclosureResult = await client.query(
    `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
     VALUES ($1, 'audio/mpeg', 0, 24, true)
     RETURNING id`,
    [itemId]
  );
  await client.query(
    `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
     VALUES ($1, $2, 'audio/mpeg')`,
    [enclosureResult.rows[0].id, 'http://localhost:2111/audio/audio-001.mp3']
  );

  const itemValueResult = await client.query(
    `INSERT INTO item_value (item_id, type, method, suggested)
     VALUES ($1, 'lightning', 'keysend', $2)
     RETURNING id`,
    [itemId, E2E_ITEM_VALUE_SUGGESTED_BTC]
  );
  await client.query(
    `INSERT INTO item_value_recipient (item_value_id, type, address, split, name, fee)
     VALUES ($1, 'node', $2, 100, 'E2E Podcast Host', false)`,
    [itemValueResult.rows[0].id, E2E_ITEM_VALUE_RECIPIENT_ADDRESS]
  );

  await client.query(
    `INSERT INTO clip (
       id_text,
       account_id,
       item_id,
       start_time,
       end_time,
       title,
       description,
       sharable_status_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, 1)`,
    [
      E2E_BOOST_EPISODE_CLIP_ID_TEXT,
      accountId,
      itemId,
      5,
      12,
      E2E_BOOST_EPISODE_CLIP_TITLE,
      'Deterministic E2E boost clip.',
    ]
  );

  console.log(
    `Seeded boost E2E channel ${E2E_BOOST_EPISODE_CHANNEL_ID_TEXT} (item ${E2E_BOOST_EPISODE_ITEM_ID_TEXT})`
  );
}

async function seedBoostNodeChannelFixture(client) {
  await seedBoostRecipientChannelFixture(client, {
    channelIdText: E2E_BOOST_NODE_CHANNEL_ID_TEXT,
    description: 'E2E seeded channel with a lightning node and no MetaBoost tag.',
    feedPiId: E2E_BOOST_NODE_FEED_PI_ID,
    feedUrl: E2E_BOOST_NODE_FEED_URL,
    imageUrl: 'https://e2e-seed-boost-node.example/channel-art.png',
    extraRecipients: [
      {
        address: E2E_BOOST_NODE_RECIPIENT_ADDRESS_B,
        name: 'Co-Host',
        split: 50,
        type: 'node',
      },
    ],
    recipientAddress: E2E_BOOST_NODE_RECIPIENT_ADDRESS,
    recipientType: 'node',
    title: 'E2E Boost Node Channel',
    valueMethod: 'keysend',
    valueType: 'lightning',
  });
}

async function seedBoostPayPalChannelFixture(client) {
  await seedBoostRecipientChannelFixture(client, {
    channelIdText: E2E_BOOST_PAYPAL_CHANNEL_ID_TEXT,
    description: 'E2E seeded channel with a PayPal recipient and no MetaBoost tag.',
    feedPiId: E2E_BOOST_PAYPAL_FEED_PI_ID,
    feedUrl: E2E_BOOST_PAYPAL_FEED_URL,
    imageUrl: 'https://e2e-seed-boost-paypal.example/channel-art.png',
    recipientAddress: 'host@example.com',
    recipientType: 'paypal',
    title: 'E2E Boost PayPal Channel',
    valueMethod: 'send',
    valueType: 'paypal',
  });
}

/**
 * Live channel whose live items carry real enclosures served by the asset server on port 2111, so
 * the live-stream media-player specs can press play. The files are progressive mp3/mp4 rather than
 * HLS manifests: they exercise enclosure selection, controller selection, and the floating video
 * portal, not live-edge or manifest-reload behavior.
 */
async function seedLiveAvFixtures(client) {
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_LIVE_AV_FEED_PI_ID,
    E2E_LIVE_AV_FEED_URL,
  ]);

  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_LIVE_AV_FEED_URL, E2E_LIVE_AV_FEED_PI_ID]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       $3
     )
     RETURNING id`,
    [E2E_LIVE_AV_CHANNEL_ID_TEXT, feedId, E2E_LIVE_AV_CHANNEL_TITLE]
  );
  const channelId = channelResult.rows[0].id;

  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
  await insertSeedChannelDescription(
    client,
    channelId,
    'E2E seeded channel with playable live audio and live video items.'
  );
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size)
     VALUES ($1, $2, 1400)`,
    [channelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );

  async function insertLiveItem({
    idText,
    guidSlug,
    title,
    enclosureType,
    enclosureUrl,
    statusName = 'live',
    startsInDays = 0,
    startsInHours = 0,
  }) {
    const itemResult = await client.query(
      `INSERT INTO item (
         id_text,
         channel_id,
         guid,
         pub_date,
         title,
         item_flag_status_id
       )
       VALUES ($1, $2, $3, NOW(), $4, 1)
       RETURNING id`,
      [idText, channelId, `${E2E_LIVE_AV_FEED_URL}#${guidSlug}`, title]
    );
    const itemId = itemResult.rows[0].id;

    await insertSeedItemDescription(
      client,
      itemId,
      `${title} deterministic E2E live-stream fixture.`
    );
    await client.query(
      `INSERT INTO item_image (item_id, url, image_width_size)
       VALUES ($1, $2, 1400)`,
      [itemId, E2E_FIXTURE_ITEM_IMAGE_URL]
    );

    await client.query(
      `INSERT INTO live_item (item_id, live_item_status_id, start_time)
       VALUES ($1, (SELECT id FROM live_item_status WHERE status = $2 LIMIT 1),
               NOW() + ($3::int * INTERVAL '1 day') + ($4::int * INTERVAL '1 hour'))`,
      [itemId, statusName, startsInDays, startsInHours]
    );

    const enclosureResult = await client.query(
      `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
       VALUES ($1, $2, 0, 0, true)
       RETURNING id`,
      [itemId, enclosureType]
    );

    await client.query(
      `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
       VALUES ($1, $2, $3)`,
      [enclosureResult.rows[0].id, enclosureUrl, enclosureType]
    );
  }

  await insertLiveItem({
    idText: E2E_LIVE_AV_AUDIO_ITEM_ID_TEXT,
    guidSlug: 'live-audio',
    title: E2E_LIVE_AV_AUDIO_ITEM_TITLE,
    enclosureType: 'audio/mpeg',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
  });
  await insertLiveItem({
    idText: E2E_LIVE_AV_VIDEO_ITEM_ID_TEXT,
    guidSlug: 'live-video',
    title: E2E_LIVE_AV_VIDEO_ITEM_TITLE,
    enclosureType: 'video/mp4',
    enclosureUrl: E2E_VIDEO_SHORT_ENCLOSURE_URL,
  });
  // Enclosure type stays a progressive MIME. The `.m3u8` path is what classifies the source as HLS.
  await insertLiveItem({
    idText: E2E_LIVE_AV_HLS_AUDIO_ITEM_ID_TEXT,
    guidSlug: 'live-hls-audio',
    title: E2E_LIVE_AV_HLS_AUDIO_ITEM_TITLE,
    enclosureType: 'audio/mpeg',
    enclosureUrl: E2E_HLS_EVENT_PLAYLIST_URL,
  });
  await insertLiveItem({
    idText: E2E_LIVE_AV_HLS_VIDEO_ITEM_ID_TEXT,
    guidSlug: 'live-hls-video',
    title: E2E_LIVE_AV_HLS_VIDEO_ITEM_TITLE,
    enclosureType: 'video/mp4',
    enclosureUrl: E2E_HLS_VIDEO_EVENT_PLAYLIST_URL,
    startsInHours: -2,
  });
  await insertLiveItem({
    idText: E2E_LIVE_AV_HLS_REWIND_ITEM_ID_TEXT,
    guidSlug: 'live-hls-rewind',
    title: E2E_LIVE_AV_HLS_REWIND_ITEM_TITLE,
    enclosureType: 'audio/mpeg',
    enclosureUrl: E2E_HLS_REWIND_EVENT_PLAYLIST_URL,
  });
  await insertLiveItem({
    idText: E2E_LIVE_AV_SCHEDULED_ITEM_ID_TEXT,
    guidSlug: 'scheduled',
    title: E2E_LIVE_AV_SCHEDULED_ITEM_TITLE,
    enclosureType: 'audio/mpeg',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
    statusName: 'pending',
    startsInDays: 1,
  });
  await insertLiveItem({
    idText: E2E_LIVE_AV_LATER_SCHEDULED_ITEM_ID_TEXT,
    guidSlug: 'scheduled-later',
    title: E2E_LIVE_AV_LATER_SCHEDULED_ITEM_TITLE,
    enclosureType: 'audio/mpeg',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
    statusName: 'pending',
    startsInDays: 3,
  });
  await insertLiveItem({
    idText: E2E_LIVE_AV_STALE_SCHEDULED_ITEM_ID_TEXT,
    guidSlug: 'scheduled-stale',
    title: E2E_LIVE_AV_STALE_SCHEDULED_ITEM_TITLE,
    enclosureType: 'audio/mpeg',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
    statusName: 'pending',
    startsInDays: -3,
  });
  // Start is three days ago so ended-item list endpoints omit this row. Item-by-id still returns it.
  await insertLiveItem({
    idText: E2E_LIVE_AV_ENDED_ITEM_ID_TEXT,
    guidSlug: 'ended',
    title: E2E_LIVE_AV_ENDED_ITEM_TITLE,
    enclosureType: 'audio/mpeg',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
    statusName: 'ended',
    startsInDays: -3,
  });

  await client.query(`UPDATE channel SET may_have_live_items = true WHERE id = $1`, [channelId]);

  console.log(
    `Seeded playable live E2E channel ${E2E_LIVE_AV_CHANNEL_ID_TEXT} (audio ${E2E_LIVE_AV_AUDIO_ITEM_ID_TEXT}, video ${E2E_LIVE_AV_VIDEO_ITEM_ID_TEXT}, hls audio ${E2E_LIVE_AV_HLS_AUDIO_ITEM_ID_TEXT}, hls video ${E2E_LIVE_AV_HLS_VIDEO_ITEM_ID_TEXT}, hls rewind ${E2E_LIVE_AV_HLS_REWIND_ITEM_ID_TEXT}, scheduled ${E2E_LIVE_AV_SCHEDULED_ITEM_ID_TEXT}, later scheduled ${E2E_LIVE_AV_LATER_SCHEDULED_ITEM_ID_TEXT}, stale scheduled ${E2E_LIVE_AV_STALE_SCHEDULED_ITEM_ID_TEXT}, ended ${E2E_LIVE_AV_ENDED_ITEM_ID_TEXT})`
  );
}

const E2E_PERF_ITEM_DESCRIPTION_UNIT =
  '<p>E2E perf item summary. Hosts &amp; guests discuss &lt;markup&gt;, entities, and a long feed body.</p>';

function buildPerfItemDescriptionHtml() {
  let html = '';
  while (html.length < 2400) {
    html += E2E_PERF_ITEM_DESCRIPTION_UNIT;
  }
  return html;
}

const PERF_REMOTE_IMAGE_URLS_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  'perf-remote-image-urls.json'
);

function assertPerfRemoteImageUrl(url) {
  if (typeof url !== 'string' || !url.startsWith('https://') || url.length > 2083) {
    throw new Error('Perf remote image URL must be an https URL of at most 2083 characters');
  }
  if (
    /[\s']/.test(url) ||
    url.includes('localhost') ||
    url.includes('127.0.0.1') ||
    url.includes('10.0.2.2')
  ) {
    throw new Error(`Perf remote image URL is not a third-party https URL: ${url}`);
  }
}

/**
 * Saved third-party artwork for the perf volume only. Each list is unique and long enough to give
 * every perf channel and item its own URL, so a list fling cannot cache-hit one shared file.
 */
function loadPerfRemoteImageUrls() {
  const parsed = JSON.parse(readFileSync(PERF_REMOTE_IMAGE_URLS_PATH, 'utf8'));
  const channelUrls = parsed.channelUrls;
  const itemUrls = parsed.itemUrls;
  if (!Array.isArray(channelUrls) || !Array.isArray(itemUrls)) {
    throw new Error(`${PERF_REMOTE_IMAGE_URLS_PATH} needs channelUrls and itemUrls arrays`);
  }
  if (channelUrls.length < E2E_PERF_CHANNEL_COUNT || itemUrls.length < E2E_PERF_ITEM_COUNT) {
    throw new Error(
      `${PERF_REMOTE_IMAGE_URLS_PATH} has ${channelUrls.length} channel URLs and ${itemUrls.length} item URLs; need ${E2E_PERF_CHANNEL_COUNT} and ${E2E_PERF_ITEM_COUNT}`
    );
  }
  const channelSlice = channelUrls.slice(0, E2E_PERF_CHANNEL_COUNT);
  const itemSlice = itemUrls.slice(0, E2E_PERF_ITEM_COUNT);
  for (const url of [...channelSlice, ...itemSlice]) {
    assertPerfRemoteImageUrl(url);
  }
  if (
    new Set(channelSlice).size !== channelSlice.length ||
    new Set(itemSlice).size !== itemSlice.length
  ) {
    throw new Error('Perf remote image URL lists must be unique within each list');
  }
  return { channelUrls: channelSlice, itemUrls: itemSlice };
}

function perfImageRows(urls) {
  return urls.map((url, index) => ({ n: index + 1, url }));
}

/**
 * Perf-volume channels and items. `PODVERSE_E2E_PERF_VOLUME=1` inserts them; every run deletes
 * them first so a flag-off seed leaves none.
 *
 * Subscribed channel lists require `feed_policy.public_visible`, so these feeds stay visible.
 * `channel_about.last_pub_date` defaults to now, which would put the rows at the front of every
 * recent directory page, so dates are pinned to 2010 and the existing fixtures stay ahead.
 * Follows attach only to the perf account.
 *
 * Artwork defaults to one local fixture image on every channel and no item images. Set
 * `PODVERSE_E2E_PERF_REMOTE_IMAGES=1` with the volume flag to assign the saved third-party URL
 * list instead. That list is perf-only; a regression seed never reads it.
 */
async function seedPerfVolumeFixtures(client) {
  const volumeOn = process.env.PODVERSE_E2E_PERF_VOLUME === '1';
  const remoteImages = process.env.PODVERSE_E2E_PERF_REMOTE_IMAGES === '1';
  if (remoteImages && !volumeOn) {
    throw new Error(
      'PODVERSE_E2E_PERF_REMOTE_IMAGES=1 requires PODVERSE_E2E_PERF_VOLUME=1. Unset it for regression E2E.'
    );
  }

  await client.query(`DELETE FROM channel WHERE id_text LIKE 'e2ePerfCh%'`);
  await client.query(`DELETE FROM feed WHERE url LIKE $1`, [`${E2E_PERF_FEED_URL_PREFIX}%`]);

  if (!volumeOn) {
    const leftover = await client.query(
      `SELECT
         (SELECT COUNT(*)::int FROM channel WHERE id_text LIKE 'e2ePerfCh%') AS channels,
         (SELECT COUNT(*)::int FROM item WHERE id_text LIKE 'e2ePerfIt%') AS items,
         (SELECT COUNT(*)::int FROM feed WHERE url LIKE $1) AS feeds`,
      [`${E2E_PERF_FEED_URL_PREFIX}%`]
    );
    const left = leftover.rows[0];
    if (left.channels !== 0 || left.items !== 0 || left.feeds !== 0) {
      throw new Error(`Perf volume survived a flag-off seed: ${JSON.stringify(left)}`);
    }
    console.log('Perf volume skipped (PODVERSE_E2E_PERF_VOLUME is not 1).');
    return;
  }

  const descriptionHtml = buildPerfItemDescriptionHtml();
  const perfDescription = seedDescriptionForStorage(descriptionHtml);
  if (
    descriptionHtml.length < 2000 ||
    descriptionHtml.length > 10000 ||
    perfDescription.value.length < 2000
  ) {
    throw new Error(
      `Perf item description length html=${descriptionHtml.length} markdown=${perfDescription.value.length} is outside 2000–10000`
    );
  }

  await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     SELECT $1 || 'feed-' || n || '.xml', 900000 + n
     FROM generate_series(1, $2::int) AS n`,
    [E2E_PERF_FEED_URL_PREFIX, E2E_PERF_CHANNEL_COUNT]
  );

  await client.query(
    `INSERT INTO feed_log (feed_id)
     SELECT f.id
     FROM feed f
     WHERE f.url LIKE $1`,
    [`${E2E_PERF_FEED_URL_PREFIX}%`]
  );

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     SELECT f.id, true, true, true
     FROM feed f
     WHERE f.url LIKE $1`,
    [`${E2E_PERF_FEED_URL_PREFIX}%`]
  );

  await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     SELECT
       'e2ePerfCh' || lpad(n::text, 3, '0'),
       f.id,
       (SELECT id FROM medium WHERE value = CASE
          WHEN n <= $3::int THEN 'podcast'
          WHEN n <= 70 THEN 'publisher-music'
          ELSE 'music' END LIMIT 1),
       'E2E Perf Channel ' || n
     FROM generate_series(1, $1::int) AS n
     JOIN feed f ON f.url = $2 || 'feed-' || n || '.xml'`,
    [E2E_PERF_CHANNEL_COUNT, E2E_PERF_FEED_URL_PREFIX, E2E_PERF_PODCAST_CHANNEL_COUNT]
  );

  await client.query(
    `INSERT INTO channel_about (channel_id, last_pub_date)
     SELECT c.id, TIMESTAMP '2010-01-01 00:00:00' + (n || ' days')::interval
     FROM generate_series(1, $1::int) AS n
     JOIN channel c ON c.id_text = 'e2ePerfCh' || lpad(n::text, 3, '0')`,
    [E2E_PERF_CHANNEL_COUNT]
  );

  await client.query(
    `INSERT INTO channel_description (channel_id, value, preview)
     SELECT c.id, 'E2E perf channel ' || n || '.', 'E2E perf channel ' || n || '.'
     FROM generate_series(1, $1::int) AS n
     JOIN channel c ON c.id_text = 'e2ePerfCh' || lpad(n::text, 3, '0')`,
    [E2E_PERF_CHANNEL_COUNT]
  );

  const remoteImageUrls = remoteImages ? loadPerfRemoteImageUrls() : null;
  if (remoteImageUrls === null) {
    await client.query(
      `INSERT INTO channel_image (channel_id, url, image_width_size)
       SELECT c.id, $1, 1400
       FROM channel c
       WHERE c.id_text LIKE 'e2ePerfCh%'`,
      [E2E_FIXTURE_CHANNEL_IMAGE_URL]
    );
  } else {
    await client.query(
      `INSERT INTO channel_image (channel_id, url)
       SELECT c.id, elem.url
       FROM jsonb_to_recordset($1::jsonb) AS elem(n int, url text)
       JOIN channel c ON c.id_text = 'e2ePerfCh' || lpad(elem.n::text, 3, '0')`,
      [JSON.stringify(perfImageRows(remoteImageUrls.channelUrls))]
    );
  }

  await client.query(
    `INSERT INTO account_following_channel (account_id, channel_id)
     SELECT a.id, c.id
     FROM channel c
     JOIN account_credentials cred ON cred.email = $1
     JOIN account a ON a.id = cred.account_id
     WHERE c.id_text LIKE 'e2ePerfCh%'`,
    [E2E_PERF_EMAIL]
  );

  await client.query(
    `INSERT INTO item (id_text, channel_id, guid, pub_date, title, item_flag_status_id)
     SELECT
       'e2ePerfIt' || lpad(n::text, 4, '0'),
       c.id,
       $1 || 'item-' || n,
       TIMESTAMP '2010-01-01 00:00:00+00' + (n || ' hours')::interval,
       'E2E Perf Item ' || n,
       1
     FROM generate_series(1, $2::int) AS n
     JOIN channel c
       ON c.id_text = 'e2ePerfCh' || lpad((((n - 1) % $3::int) + 1)::text, 3, '0')`,
    [E2E_PERF_FEED_URL_PREFIX, E2E_PERF_ITEM_COUNT, E2E_PERF_PODCAST_CHANNEL_COUNT]
  );

  if (remoteImageUrls !== null) {
    await client.query(
      `INSERT INTO item_image (item_id, url)
       SELECT i.id, elem.url
       FROM jsonb_to_recordset($1::jsonb) AS elem(n int, url text)
       JOIN item i ON i.id_text = 'e2ePerfIt' || lpad(elem.n::text, 4, '0')`,
      [JSON.stringify(perfImageRows(remoteImageUrls.itemUrls))]
    );
  }

  await client.query(
    `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
     SELECT i.id, 'audio/mpeg', 0, 24, true
     FROM item i
     WHERE i.id_text LIKE 'e2ePerfIt%'`
  );

  await client.query(
    `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
     SELECT e.id, $1, 'audio/mpeg'
     FROM item_enclosure e
     JOIN item i ON i.id = e.item_id
     WHERE i.id_text LIKE 'e2ePerfIt%'`,
    [E2E_PODCAST_SHORT_ENCLOSURE_URL]
  );

  await client.query(
    `INSERT INTO item_description (item_id, value, preview)
     SELECT i.id, $1, $2
     FROM item i
     WHERE i.id_text LIKE 'e2ePerfIt%'`,
    [perfDescription.value, perfDescription.preview]
  );

  const counts = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM channel WHERE id_text LIKE 'e2ePerfCh%') AS channels,
       (SELECT COUNT(*)::int FROM channel c
          JOIN medium m ON m.id = c.medium_id
          WHERE c.id_text LIKE 'e2ePerfCh%' AND m.value = 'podcast') AS podcasts,
       (SELECT COUNT(*)::int FROM channel c
          JOIN medium m ON m.id = c.medium_id
          WHERE c.id_text LIKE 'e2ePerfCh%' AND m.value = 'publisher-music') AS artists,
       (SELECT COUNT(*)::int FROM channel c
          JOIN medium m ON m.id = c.medium_id
          WHERE c.id_text LIKE 'e2ePerfCh%' AND m.value = 'music') AS albums,
       (SELECT COUNT(*)::int FROM channel_about ca
          JOIN channel c ON c.id = ca.channel_id
          WHERE c.id_text LIKE 'e2ePerfCh%') AS abouts,
       (SELECT COUNT(*)::int FROM item WHERE id_text LIKE 'e2ePerfIt%') AS items,
       (SELECT MIN(char_length(d.value)) FROM item_description d
          JOIN item i ON i.id = d.item_id
          WHERE i.id_text LIKE 'e2ePerfIt%') AS min_description,
       (SELECT COUNT(*)::int FROM feed_policy fp
          JOIN feed f ON f.id = fp.feed_id
          WHERE f.url LIKE $1 AND fp.public_visible) AS visible_feeds,
       (SELECT COUNT(*)::int FROM account_following_channel afc
          JOIN account_credentials cred ON cred.account_id = afc.account_id
          JOIN channel c ON c.id = afc.channel_id
          WHERE cred.email = $2 AND c.id_text LIKE 'e2ePerfCh%') AS perf_follows,
       (SELECT COUNT(*)::int FROM account_following_channel afc
          JOIN account_credentials cred ON cred.account_id = afc.account_id
          JOIN channel c ON c.id = afc.channel_id
          WHERE cred.email = $3 AND c.id_text LIKE 'e2ePerfCh%') AS primary_perf_follows,
       (SELECT COUNT(*)::int FROM channel_image ci
          JOIN channel c ON c.id = ci.channel_id
          WHERE c.id_text LIKE 'e2ePerfCh%') AS channel_images,
       (SELECT COUNT(DISTINCT ci.url)::int FROM channel_image ci
          JOIN channel c ON c.id = ci.channel_id
          WHERE c.id_text LIKE 'e2ePerfCh%') AS channel_image_urls,
       (SELECT COUNT(*)::int FROM item_image ii
          JOIN item i ON i.id = ii.item_id
          WHERE i.id_text LIKE 'e2ePerfIt%') AS item_images,
       (SELECT COUNT(DISTINCT ii.url)::int FROM item_image ii
          JOIN item i ON i.id = ii.item_id
          WHERE i.id_text LIKE 'e2ePerfIt%') AS item_image_urls,
       (SELECT COUNT(*)::int FROM channel_image ci
          JOIN channel c ON c.id = ci.channel_id
          WHERE c.id_text LIKE 'e2ePerfCh%' AND ci.url = $4) AS fixture_channel_images`,
    [`${E2E_PERF_FEED_URL_PREFIX}%`, E2E_PERF_EMAIL, E2E_USER_EMAIL, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );
  const row = counts.rows[0];
  const channels = Number(row.channels);
  const podcasts = Number(row.podcasts);
  const artists = Number(row.artists);
  const albums = Number(row.albums);
  const abouts = Number(row.abouts);
  const items = Number(row.items);
  const minDescription = Number(row.min_description);
  const visibleFeeds = Number(row.visible_feeds);
  const perfFollows = Number(row.perf_follows);
  const primaryPerfFollows = Number(row.primary_perf_follows);
  const channelImages = Number(row.channel_images);
  const channelImageUrls = Number(row.channel_image_urls);
  const itemImages = Number(row.item_images);
  const itemImageUrls = Number(row.item_image_urls);
  const fixtureChannelImages = Number(row.fixture_channel_images);
  const imagesOk = remoteImages
    ? channelImages === E2E_PERF_CHANNEL_COUNT &&
      channelImageUrls === E2E_PERF_CHANNEL_COUNT &&
      itemImages === E2E_PERF_ITEM_COUNT &&
      itemImageUrls === E2E_PERF_ITEM_COUNT &&
      fixtureChannelImages === 0
    : channelImages === E2E_PERF_CHANNEL_COUNT &&
      channelImageUrls === 1 &&
      itemImages === 0 &&
      fixtureChannelImages === E2E_PERF_CHANNEL_COUNT;
  if (
    channels !== E2E_PERF_CHANNEL_COUNT ||
    podcasts !== E2E_PERF_PODCAST_CHANNEL_COUNT ||
    artists !== 30 ||
    albums !== 30 ||
    abouts !== E2E_PERF_CHANNEL_COUNT ||
    items !== E2E_PERF_ITEM_COUNT ||
    minDescription < 2000 ||
    visibleFeeds !== E2E_PERF_CHANNEL_COUNT ||
    perfFollows !== E2E_PERF_CHANNEL_COUNT ||
    primaryPerfFollows !== 0 ||
    !imagesOk
  ) {
    throw new Error(`Perf volume counts were ${JSON.stringify(row)}`);
  }

  const artwork =
    remoteImageUrls === null
      ? 'shared local channel image, no item images'
      : `${channelImageUrls} unique channel URLs, ${itemImageUrls} unique item URLs`;
  console.log(
    `Seeded perf volume: ${row.channels} channels, ${row.items} items, followed by ${E2E_PERF_EMAIL} (${artwork})`
  );
}

async function seedBillingTestCheckout(client) {
  await client.query(
    `INSERT INTO billing_checkout_channel (processor_id, platform, enabled)
     VALUES ('test', 'web', true),
            ('test', 'ios', true),
            ('test', 'android', true)
     ON CONFLICT (processor_id, platform) DO UPDATE SET enabled = true`
  );
  await client.query(
    `INSERT INTO billing_processor_product (
       processor_id, external_product_id, billing_product_id, billing_cadence, is_active
     ) VALUES
       ('test', 'e2e-test-monthly-once', 1, 'monthly', true),
       ('test', 'e2e-test-annual-once', 1, 'annual', true)
     ON CONFLICT ON CONSTRAINT billing_processor_product_external_key DO NOTHING`
  );
}

async function seedMergedChannelRedirect(client) {
  await client.query(`DELETE FROM channel_merge WHERE from_podcast_index_id = ANY($1::int[])`, [
    [E2E_MERGED_OLD_FEED_PI_ID, E2E_MERGED_SURVIVOR_FEED_PI_ID],
  ]);
  await client.query(`DELETE FROM feed WHERE podcast_index_id = ANY($1::int[])`, [
    [E2E_MERGED_OLD_FEED_PI_ID, E2E_MERGED_SURVIVOR_FEED_PI_ID],
  ]);

  async function insertShow({ podcastIndexId, idText, title, url, publicVisible }) {
    const feedResult = await client.query(
      `INSERT INTO feed (url, podcast_index_id) VALUES ($1, $2) RETURNING id`,
      [url, podcastIndexId]
    );
    const feedId = feedResult.rows[0].id;
    await client.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, $2, true)`,
      [feedId, publicVisible]
    );
    const channelResult = await client.query(
      `INSERT INTO channel (id_text, feed_id, medium_id, title)
       VALUES (
         $1,
         $2,
         (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
         $3
       )
       RETURNING id`,
      [idText, feedId, title]
    );
    const channelId = channelResult.rows[0].id;
    await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
    await insertSeedChannelDescription(client, channelId, `${title} description.`);
    await client.query(
      `INSERT INTO channel_image (channel_id, url, image_width_size) VALUES ($1, $2, 1400)`,
      [channelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
    );
    return { feedId, channelId };
  }

  const oldShow = await insertShow({
    podcastIndexId: E2E_MERGED_OLD_FEED_PI_ID,
    idText: E2E_MERGED_OLD_CHANNEL_ID_TEXT,
    title: 'E2E Merged Podcast',
    url: 'https://e2e-seed-merge-old.example/podcast.xml',
    publicVisible: false,
  });
  const survivor = await insertShow({
    podcastIndexId: E2E_MERGED_SURVIVOR_FEED_PI_ID,
    idText: E2E_MERGED_SURVIVOR_CHANNEL_ID_TEXT,
    title: 'E2E Merge Survivor',
    url: 'https://e2e-seed-merge-survivor.example/podcast.xml',
    publicVisible: true,
  });

  await client.query(
    `UPDATE feed_lifecycle_state
     SET feed_lifecycle_state_type_id = (
       SELECT id FROM feed_lifecycle_state_type WHERE state_key = 'merged'
     ),
     updated_by_source = 'system'
     WHERE feed_id = $1`,
    [oldShow.feedId]
  );

  const sharedGuid = 'https://e2e-seed-merge.example/item-guid/shared';
  const oldItem = await client.query(
    `INSERT INTO item (id_text, channel_id, guid, pub_date, title, item_flag_status_id)
     VALUES ($1, $2, $3, NOW(), 'E2E Merged Episode', 1)
     RETURNING id`,
    [E2E_MERGED_OLD_ITEM_ID_TEXT, oldShow.channelId, sharedGuid]
  );
  const survivorItem = await client.query(
    `INSERT INTO item (id_text, channel_id, guid, pub_date, title, item_flag_status_id)
     VALUES ($1, $2, $3, NOW(), 'E2E Survivor Episode', 1)
     RETURNING id`,
    [E2E_MERGED_SURVIVOR_ITEM_ID_TEXT, survivor.channelId, sharedGuid]
  );
  await client.query(
    `INSERT INTO item (id_text, channel_id, guid, pub_date, title, item_flag_status_id)
     VALUES ($1, $2, $3, NOW(), 'E2E Unmatched Episode', 1)`,
    [
      E2E_MERGED_UNMATCHED_ITEM_ID_TEXT,
      oldShow.channelId,
      'https://e2e-seed-merge.example/item-guid/unmatched',
    ]
  );

  const merge = await client.query(
    `INSERT INTO channel_merge (
       from_podcast_index_id,
       to_podcast_index_id,
       from_channel_id,
       to_channel_id,
       mode,
       status,
       confidence,
       match_stats,
       applied_at
     )
     VALUES ($1, $2, $3, $4, 'absorb', 'applied', 1, '{}'::jsonb, NOW())
     RETURNING id`,
    [
      E2E_MERGED_OLD_FEED_PI_ID,
      E2E_MERGED_SURVIVOR_FEED_PI_ID,
      oldShow.channelId,
      survivor.channelId,
    ]
  );
  await client.query(
    `INSERT INTO item_merge_map (channel_merge_id, from_item_id, to_item_id, match_tier)
     VALUES ($1, $2, $3, 'guid')`,
    [merge.rows[0].id, oldItem.rows[0].id, survivorItem.rows[0].id]
  );

  console.log(
    `Seeded merged channel redirect ${E2E_MERGED_OLD_CHANNEL_ID_TEXT} -> ${E2E_MERGED_SURVIVOR_CHANNEL_ID_TEXT}`
  );
}

async function seedRemovedContentFixtures(client, accountId) {
  await client.query(`DELETE FROM clip WHERE id_text = $1`, [E2E_REMOVED_CLIP_ID_TEXT]);
  await client.query(`DELETE FROM playlist WHERE id_text = $1`, [E2E_REMOVED_PLAYLIST_ID_TEXT]);
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1`, [
    E2E_ARCHIVED_SHOW_FEED_PI_ID,
  ]);

  const removedSource = {
    kind: 'item',
    item_title: E2E_REMOVED_EPISODE_TITLE,
    channel_title: E2E_REMOVED_SHOW_TITLE,
    pub_date: null,
    soundbite_title: null,
  };

  await client.query(
    `INSERT INTO clip (
       id_text, account_id, item_id, start_time, title, sharable_status_id,
       removed_source, source_removed_at
     ) VALUES ($1, $2, NULL, 0, $3, 1, $4::jsonb, $5)`,
    [
      E2E_REMOVED_CLIP_ID_TEXT,
      accountId,
      E2E_REMOVED_CLIP_TITLE,
      JSON.stringify(removedSource),
      E2E_REMOVED_SOURCE_AT,
    ]
  );

  const chaptered = await client.query(`SELECT id FROM item WHERE id_text = $1`, [
    E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT,
  ]);
  if (!chaptered.rows[0]) {
    throw new Error(`Missing seeded episode ${E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT}`);
  }

  const playlist = await client.query(
    `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id)
     VALUES (
       $1,
       $2,
       1,
       $3,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1)
     )
     RETURNING id`,
    [E2E_REMOVED_PLAYLIST_ID_TEXT, accountId, E2E_REMOVED_PLAYLIST_TITLE]
  );
  const playlistId = playlist.rows[0].id;
  await client.query(
    `INSERT INTO playlist_resource (playlist_id, list_position, item_id) VALUES ($1, '1', $2)`,
    [playlistId, chaptered.rows[0].id]
  );
  await client.query(
    `INSERT INTO playlist_resource (playlist_id, list_position, removed_source, source_removed_at)
     VALUES ($1, '2', $2::jsonb, $3)`,
    [playlistId, JSON.stringify(removedSource), E2E_REMOVED_SOURCE_AT]
  );

  const feed = await client.query(
    `INSERT INTO feed (url, podcast_index_id) VALUES ($1, $2) RETURNING id`,
    [E2E_ARCHIVED_SHOW_FEED_URL, E2E_ARCHIVED_SHOW_FEED_PI_ID]
  );
  const feedId = feed.rows[0].id;
  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );
  const channel = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title, follow_conversion_status)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       $3,
       'converted'
     )
     RETURNING id`,
    [E2E_ARCHIVED_SHOW_ID_TEXT, feedId, E2E_ARCHIVED_SHOW_TITLE]
  );
  const channelId = channel.rows[0].id;
  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
  await insertSeedChannelDescription(client, channelId, `${E2E_ARCHIVED_SHOW_TITLE} description.`);
  await client.query(
    `INSERT INTO channel_image (channel_id, url, image_width_size) VALUES ($1, $2, 1400)`,
    [channelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
  );
  await client.query(
    `UPDATE feed_lifecycle_state
     SET feed_lifecycle_state_type_id = (
       SELECT id FROM feed_lifecycle_state_type WHERE state_key = 'archived'
     ),
     updated_by_source = 'system'
     WHERE feed_id = $1`,
    [feedId]
  );
  await client.query(
    `INSERT INTO account_following_channel (account_id, channel_id)
     VALUES ($1, $2)
     ON CONFLICT (account_id, channel_id) DO NOTHING`,
    [accountId, channelId]
  );
  await client.query(
    `INSERT INTO account_content_log (
       account_id,
       log_type,
       channel_id_text,
       channel_title,
       reason,
       follow_outcome,
       clip_count,
       playlist_entry_count,
       updated_at
     )
     VALUES ($1, 'removed_content', $2, $3, 'left_directory', 'ended', 0, 0, NOW())
     ON CONFLICT (account_id, log_type, channel_id_text) DO NOTHING`,
    [accountId, E2E_ARCHIVED_SHOW_ID_TEXT, E2E_ARCHIVED_SHOW_TITLE]
  );
}

async function seedTasteProfileFixtures(client) {
  const accountResult = await client.query(
    `SELECT ac.account_id FROM account_credentials ac WHERE ac.email = $1`,
    [E2E_TASTE_PROFILE_EMAIL]
  );
  if (!accountResult.rows[0]) {
    console.log('Skipping taste-profile fixtures: account not seeded');
    return;
  }
  const accountId = accountResult.rows[0].account_id;

  await client.query(`DELETE FROM listener_identity.stats_listener WHERE account_id = $1`, [
    accountId,
  ]);
  const listenerResult = await client.query(
    `INSERT INTO listener_identity.stats_listener (account_id) VALUES ($1) RETURNING listener_id`,
    [accountId]
  );
  const listenerId = listenerResult.rows[0].listener_id;

  const channelIdTexts = [
    E2E_PODCAST_CHANNEL_ID_TEXT,
    E2E_VIDEO_CHANNEL_ID_TEXT,
    E2E_DIRECTORY_ARTIST_ID_TEXT,
    E2E_HLS_CHANNEL_ID_TEXT,
  ];
  const channelResult = await client.query(
    `SELECT id, id_text FROM channel WHERE id_text = ANY($1::text[])`,
    [channelIdTexts]
  );
  const channelIdByText = new Map(channelResult.rows.map((row) => [row.id_text, row.id]));
  for (const idText of channelIdTexts) {
    if (!channelIdByText.has(idText)) {
      throw new Error(`Taste-profile fixtures: channel ${idText} not seeded`);
    }
  }

  await client.query(
    `INSERT INTO stats_taste_profile (
       listener_id,
       channel_id,
       listen_count,
       completion_count,
       first_listened_at,
       last_listened_at,
       recent_score,
       long_term_score,
       scores_updated_at
     )
     VALUES
       (
         $1,
         $2,
         3,
         1,
         NOW() - INTERVAL '20 days',
         NOW() - INTERVAL '1 day',
         1.5,
         2.8,
         NOW() - INTERVAL '1 day'
       ),
       (
         $1,
         $3,
         2,
         0,
         NOW() - INTERVAL '30 days',
         NOW() - INTERVAL '2 days',
         0.9,
         1.9,
         NOW() - INTERVAL '2 days'
       )`,
    [
      listenerId,
      channelIdByText.get(E2E_PODCAST_CHANNEL_ID_TEXT),
      channelIdByText.get(E2E_VIDEO_CHANNEL_ID_TEXT),
    ]
  );

  await client.query(
    `INSERT INTO stats_taste_profile_hidden (listener_id, channel_id, hidden_at)
     VALUES ($1, $2, NOW() - INTERVAL '3 days')`,
    [listenerId, channelIdByText.get(E2E_DIRECTORY_ARTIST_ID_TEXT)]
  );

  await client.query(
    `INSERT INTO stats_recommendation (listener_id, channel_id, score, strength, computed_at, source)
       VALUES ($1, $2, 7.5, 5, NOW() - INTERVAL '1 day', 1)`,
    [listenerId, channelIdByText.get(E2E_HLS_CHANNEL_ID_TEXT)]
  );
  await client.query(
    `INSERT INTO stats_recommendation_state (listener_id, computed_at)
     VALUES ($1, NOW() - INTERVAL '1 day')`,
    [listenerId]
  );

  console.log(`Seeded taste-profile fixtures for ${E2E_TASTE_PROFILE_EMAIL}`);
}

async function seedRemoteItemStubFixtures(client) {
  await client.query(
    `DELETE FROM remote_channel_stub
     WHERE index_provider = 'podcast_index' AND provider_feed_id = ANY($1::text[])`,
    [[String(E2E_PODROLL_STUB_PODCAST_INDEX_ID), String(E2E_CHANNEL_REMOTE_STUB_PODCAST_INDEX_ID)]]
  );
  await client.query(`DELETE FROM feed WHERE podcast_index_id = ANY($1::int[])`, [
    [E2E_REMOTE_ITEM_CHANNEL_FEED_PI_ID, E2E_REMOTE_ITEM_ALBUM_FEED_PI_ID],
  ]);

  async function insertSourceChannel({
    podcastIndexId,
    feedUrl,
    idText,
    title,
    mediumValue,
    description,
  }) {
    const feedResult = await client.query(
      `INSERT INTO feed (url, podcast_index_id)
       VALUES ($1, $2)
       RETURNING id`,
      [feedUrl, podcastIndexId]
    );
    const feedId = feedResult.rows[0].id;

    await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);
    await client.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, true, true)`,
      [feedId]
    );

    const channelResult = await client.query(
      `INSERT INTO channel (id_text, feed_id, medium_id, title)
       VALUES (
         $1,
         $2,
         (SELECT id FROM medium WHERE value = $3 LIMIT 1),
         $4
       )
       RETURNING id`,
      [idText, feedId, mediumValue, title]
    );
    const channelId = channelResult.rows[0].id;

    await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
    await insertSeedChannelDescription(client, channelId, description);
    return channelId;
  }

  async function insertRemoteChannelStub({
    providerFeedId,
    feedGuid,
    feedUrl,
    title,
    author,
    itemGuid,
    itemTitle,
  }) {
    const stubResult = await client.query(
      `INSERT INTO remote_channel_stub (
         index_provider, provider_feed_id, feed_guid, feed_url, title, author, image_url, medium_id
       ) VALUES (
         'podcast_index', $1, $2, $3, $4, $5, $6,
         (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1)
       )
       RETURNING id`,
      [providerFeedId, feedGuid, feedUrl, title, author, E2E_REMOTE_ITEM_STUB_IMAGE_URL]
    );
    const stubId = stubResult.rows[0].id;

    await client.query(
      `INSERT INTO remote_channel_stub_alias (remote_channel_stub_id, key_kind, key_value)
       VALUES ($1, 'feed_guid', $2), ($1, 'feed_url', $3)`,
      [stubId, feedGuid.toLowerCase(), feedUrl]
    );
    await client.query(
      `INSERT INTO remote_item_stub (
         remote_channel_stub_id, item_guid, title, image_url, pub_date, duration_seconds
       )
       VALUES ($1, $2, $3, NULL, $4, $5)`,
      [
        stubId,
        itemGuid,
        itemTitle,
        E2E_REMOTE_ITEM_STUB_PUB_DATE,
        E2E_REMOTE_ITEM_STUB_DURATION_SECONDS,
      ]
    );
  }

  const podcastChannelId = await insertSourceChannel({
    podcastIndexId: E2E_REMOTE_ITEM_CHANNEL_FEED_PI_ID,
    feedUrl: E2E_REMOTE_ITEM_CHANNEL_FEED_URL,
    idText: E2E_REMOTE_ITEM_CHANNEL_ID_TEXT,
    title: E2E_REMOTE_ITEM_CHANNEL_TITLE,
    mediumValue: 'podcast',
    description:
      'E2E seeded podcast whose podroll lists a stubbed show, a stubbed episode, and an unknown show.',
  });

  const albumChannelId = await insertSourceChannel({
    podcastIndexId: E2E_REMOTE_ITEM_ALBUM_FEED_PI_ID,
    feedUrl: E2E_REMOTE_ITEM_ALBUM_FEED_URL,
    idText: E2E_REMOTE_ITEM_ALBUM_ID_TEXT,
    title: E2E_REMOTE_ITEM_ALBUM_TITLE,
    mediumValue: 'music',
    description: 'E2E seeded album whose remote items list a stubbed show.',
  });

  await insertRemoteChannelStub({
    providerFeedId: String(E2E_PODROLL_STUB_PODCAST_INDEX_ID),
    feedGuid: E2E_PODROLL_STUB_FEED_GUID,
    feedUrl: E2E_PODROLL_STUB_FEED_URL,
    title: E2E_PODROLL_STUB_TITLE,
    author: null,
    itemGuid: E2E_PODROLL_STUB_ITEM_GUID,
    itemTitle: E2E_PODROLL_STUB_ITEM_TITLE,
  });

  await insertRemoteChannelStub({
    providerFeedId: String(E2E_CHANNEL_REMOTE_STUB_PODCAST_INDEX_ID),
    feedGuid: E2E_CHANNEL_REMOTE_STUB_FEED_GUID,
    feedUrl: E2E_CHANNEL_REMOTE_STUB_FEED_URL,
    title: E2E_CHANNEL_REMOTE_STUB_TITLE,
    author: E2E_CHANNEL_REMOTE_STUB_AUTHOR,
    itemGuid: E2E_CHANNEL_REMOTE_STUB_ITEM_GUID,
    itemTitle: E2E_CHANNEL_REMOTE_STUB_ITEM_TITLE,
  });

  const podrollResult = await client.query(
    `INSERT INTO channel_podroll (channel_id) VALUES ($1) RETURNING id`,
    [podcastChannelId]
  );
  const podrollId = podrollResult.rows[0].id;
  const podcastMediumId = `(SELECT id FROM medium WHERE value = 'podcast' LIMIT 1)`;

  await client.query(
    `INSERT INTO channel_podroll_remote_item (
       channel_podroll_id, feed_guid, feed_url, item_guid, title, medium_id
     )
     VALUES
       ($1, $2, $3, NULL, $4, ${podcastMediumId}),
       ($1, $2, $3, $5, $6, ${podcastMediumId}),
       ($1, $7, NULL, NULL, $8, ${podcastMediumId})`,
    [
      podrollId,
      E2E_PODROLL_STUB_FEED_GUID,
      E2E_PODROLL_STUB_FEED_URL,
      E2E_PODROLL_STUB_TITLE,
      E2E_PODROLL_STUB_ITEM_GUID,
      E2E_PODROLL_STUB_ITEM_TITLE,
      E2E_PODROLL_UNKNOWN_FEED_GUID,
      E2E_PODROLL_UNKNOWN_TITLE,
    ]
  );

  await client.query(
    `INSERT INTO channel_remote_item (channel_id, feed_guid, feed_url, item_guid, title, medium_id)
     VALUES
       ($1, $2, $3, NULL, $4, ${podcastMediumId}),
       ($1, $2, $3, $5, $6, ${podcastMediumId}),
       ($1, $7, NULL, NULL, $8, ${podcastMediumId})`,
    [
      podcastChannelId,
      E2E_CHANNEL_REMOTE_STUB_FEED_GUID,
      E2E_CHANNEL_REMOTE_STUB_FEED_URL,
      E2E_CHANNEL_REMOTE_STUB_TITLE,
      E2E_CHANNEL_REMOTE_STUB_ITEM_GUID,
      E2E_CHANNEL_REMOTE_STUB_ITEM_TITLE,
      E2E_CHANNEL_REMOTE_UNKNOWN_FEED_GUID,
      E2E_CHANNEL_REMOTE_UNKNOWN_TITLE,
    ]
  );

  await client.query(
    `INSERT INTO channel_remote_item (channel_id, feed_guid, feed_url, item_guid, title, medium_id)
     VALUES ($1, $2, $3, NULL, $4, ${podcastMediumId})`,
    [
      albumChannelId,
      E2E_CHANNEL_REMOTE_STUB_FEED_GUID,
      E2E_CHANNEL_REMOTE_STUB_FEED_URL,
      E2E_CHANNEL_REMOTE_STUB_TITLE,
    ]
  );

  console.log(
    `Seeded remote item stub channels ${E2E_REMOTE_ITEM_CHANNEL_ID_TEXT} (podroll) and ${E2E_REMOTE_ITEM_ALBUM_ID_TEXT} (album remote item)`
  );
}

async function seedDirectoryMatchChannel(client) {
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_DIRECTORY_MATCH_FEED_PI_ID,
    E2E_DIRECTORY_MATCH_FEED_URL,
  ]);

  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_DIRECTORY_MATCH_FEED_URL, E2E_DIRECTORY_MATCH_FEED_PI_ID]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       'E2E Directory Match Podcast'
     )
     RETURNING id`,
    [E2E_DIRECTORY_MATCH_CHANNEL_ID_TEXT, feedId]
  );
  const channelId = channelResult.rows[0].id;
  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);

  const items = [
    {
      idText: E2E_DIRECTORY_MATCH_ITEM_1_ID_TEXT,
      guid: E2E_DIRECTORY_MATCH_ITEM_1_GUID,
      enclosureUrl: E2E_DIRECTORY_MATCH_ITEM_1_ENCLOSURE_URL,
      title: 'E2E Directory Match Episode 1',
    },
    {
      idText: E2E_DIRECTORY_MATCH_ITEM_2_ID_TEXT,
      guid: E2E_DIRECTORY_MATCH_ITEM_2_GUID,
      enclosureUrl: E2E_DIRECTORY_MATCH_ITEM_2_ENCLOSURE_URL,
      title: 'E2E Directory Match Episode 2',
    },
  ];
  for (const item of items) {
    await client.query(
      `INSERT INTO item (
         id_text,
         channel_id,
         guid,
         guid_enclosure_url,
         pub_date,
         title,
         item_flag_status_id
       )
       VALUES ($1, $2, $3, $4, NOW(), $5, 1)`,
      [item.idText, channelId, item.guid, item.enclosureUrl, item.title]
    );
  }

  console.log(
    `Seeded directory-match channel ${E2E_DIRECTORY_MATCH_CHANNEL_ID_TEXT} (items ${E2E_DIRECTORY_MATCH_ITEM_1_ID_TEXT}, ${E2E_DIRECTORY_MATCH_ITEM_2_ID_TEXT})`
  );
}

async function seedPodcasting20CarryoverChannel(client) {
  await client.query(`DELETE FROM feed WHERE podcast_index_id = $1 OR url = $2`, [
    E2E_PC20_FEED_PI_ID,
    E2E_PC20_FEED_URL,
  ]);

  const feedResult = await client.query(
    `INSERT INTO feed (url, podcast_index_id)
     VALUES ($1, $2)
     RETURNING id`,
    [E2E_PC20_FEED_URL, E2E_PC20_FEED_PI_ID]
  );
  const feedId = feedResult.rows[0].id;

  await client.query(
    `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
     VALUES ($1, true, true, true)`,
    [feedId]
  );

  const channelResult = await client.query(
    `INSERT INTO channel (id_text, feed_id, medium_id, title)
     VALUES (
       $1,
       $2,
       (SELECT id FROM medium WHERE value = 'podcast' LIMIT 1),
       'Podcasting 2.0'
     )
     RETURNING id`,
    [E2E_PC20_CHANNEL_ID_TEXT, feedId]
  );
  const channelId = channelResult.rows[0].id;
  await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
  await insertSeedChannelDescription(
    client,
    channelId,
    'The Podcast Index presents Podcasting 2.0 - Upgrading Podcasting'
  );

  for (const item of E2E_PC20_ITEMS) {
    const itemResult = await client.query(
      `INSERT INTO item (
         id_text,
         channel_id,
         guid,
         guid_enclosure_url,
         pub_date,
         title,
         item_flag_status_id
       )
       VALUES ($1, $2, $3, $4, $5::timestamptz, $6, 1)
       RETURNING id`,
      [item.idText, channelId, item.guid, item.enclosureUrl, item.pubDate, item.title]
    );
    const itemId = itemResult.rows[0].id;

    await client.query(
      `INSERT INTO item_about (item_id, duration)
       VALUES ($1, $2)`,
      [itemId, item.durationSeconds]
    );
    await insertSeedItemDescription(client, itemId, `Podcasting 2.0 ${item.title}.`);

    const enclosureResult = await client.query(
      `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
       VALUES ($1, 'audio/mpeg', $2, 96, true)
       RETURNING id`,
      [itemId, item.enclosureLength]
    );
    await client.query(
      `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
       VALUES ($1, $2, 'audio/mpeg')`,
      [enclosureResult.rows[0].id, item.enclosureUrl]
    );
  }

  await client.query(
    `DELETE FROM legacy_id_map
     WHERE (legacy_kind = 'podcast' AND legacy_id = $1)
        OR (legacy_kind = 'episode' AND legacy_id = $2)`,
    [E2E_PC20_V4_PODCAST_ID, E2E_PC20_V4_MAPPED_EPISODE_ID]
  );
  await client.query(
    `INSERT INTO legacy_id_map (
       legacy_kind, legacy_id, v5_kind, v5_id_text, resolve_key, v4_feed_url, status
     )
     VALUES
       ('podcast', $1, 'channel', $2, NULL, $3, 'mapped'),
       ('episode', $4, 'item', $5, NULL, NULL, 'mapped')`,
    [
      E2E_PC20_V4_PODCAST_ID,
      E2E_PC20_CHANNEL_ID_TEXT,
      E2E_PC20_FEED_URL,
      E2E_PC20_V4_MAPPED_EPISODE_ID,
      'e2ePc20Ep275',
    ]
  );

  console.log(
    `Seeded Podcasting 2.0 channel ${E2E_PC20_CHANNEL_ID_TEXT} (Podcast Index ${E2E_PC20_FEED_PI_ID}) with v4 ids ${E2E_PC20_V4_PODCAST_ID}, ${E2E_PC20_V4_MAPPED_EPISODE_ID}`
  );
}

async function seedFundingFixtures(client) {
  const FEED_URL = 'https://e2e-seed-funding.example/podcast.xml';
  const ALBUM_FEED_URL = 'https://e2e-seed-funding.example/album.xml';
  const FEED_PI_ID = 876543248;
  const ALBUM_FEED_PI_ID = 876543249;

  await client.query(
    `DELETE FROM feed
     WHERE podcast_index_id = ANY($1::int[])
        OR url = ANY($2::text[])`,
    [
      [FEED_PI_ID, ALBUM_FEED_PI_ID],
      [FEED_URL, ALBUM_FEED_URL],
    ]
  );

  async function insertChannel({ feedUrl, feedPiId, idText, mediumValue, title, funding }) {
    const feedResult = await client.query(
      `INSERT INTO feed (url, podcast_index_id)
       VALUES ($1, $2)
       RETURNING id`,
      [feedUrl, feedPiId]
    );
    const feedId = feedResult.rows[0].id;

    await client.query(`INSERT INTO feed_log (feed_id) VALUES ($1)`, [feedId]);
    await client.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, true, true)`,
      [feedId]
    );

    const channelResult = await client.query(
      `INSERT INTO channel (id_text, feed_id, medium_id, title)
       VALUES (
         $1,
         $2,
         (SELECT id FROM medium WHERE value = $3 LIMIT 1),
         $4
       )
       RETURNING id`,
      [idText, feedId, mediumValue, title]
    );
    const channelId = channelResult.rows[0].id;

    await client.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channelId]);
    await insertSeedChannelDescription(
      client,
      channelId,
      `${title} deterministic funding fixture.`
    );
    await client.query(
      `INSERT INTO channel_image (channel_id, url, image_width_size)
       VALUES ($1, $2, 1400)`,
      [channelId, E2E_FIXTURE_CHANNEL_IMAGE_URL]
    );
    await client.query(
      `INSERT INTO channel_funding (channel_id, url, title)
       VALUES ($1, $2, $3)`,
      [channelId, funding.url, funding.title]
    );
    return channelId;
  }

  async function insertItem(channelId, item) {
    const itemResult = await client.query(
      `INSERT INTO item (
         id_text,
         channel_id,
         guid,
         pub_date,
         title,
         item_flag_status_id
       )
       VALUES ($1, $2, $3, NOW(), $4, 1)
       RETURNING id`,
      [item.idText, channelId, `${item.feedUrl}#${item.guidSlug}`, item.title]
    );
    const itemId = itemResult.rows[0].id;

    await client.query(
      `INSERT INTO item_about (item_id, duration)
       VALUES ($1, $2)`,
      [itemId, 60]
    );
    await insertSeedItemDescription(client, itemId, `${item.title} deterministic funding fixture.`);
    await client.query(
      `INSERT INTO item_image (item_id, url, image_width_size)
       VALUES ($1, $2, 1400)`,
      [itemId, E2E_FIXTURE_ITEM_IMAGE_URL]
    );

    const enclosureResult = await client.query(
      `INSERT INTO item_enclosure (item_id, type, length, bitrate, item_enclosure_default)
       VALUES ($1, 'audio/mpeg', 0, 24, true)
       RETURNING id`,
      [itemId]
    );
    await client.query(
      `INSERT INTO item_enclosure_source (item_enclosure_id, uri, content_type)
       VALUES ($1, $2, 'audio/mpeg')`,
      [enclosureResult.rows[0].id, item.enclosureUrl]
    );

    if (item.funding !== undefined) {
      await client.query(
        `INSERT INTO item_funding (item_id, url, title)
         VALUES ($1, $2, $3)`,
        [itemId, item.funding.url, item.funding.title]
      );
    }
    return itemId;
  }

  const podcastChannelId = await insertChannel({
    feedUrl: FEED_URL,
    feedPiId: FEED_PI_ID,
    idText: 'e2eFundChn01',
    mediumValue: 'podcast',
    title: 'E2E Funding Podcast',
    funding: {
      url: 'https://e2e-seed-podcast.example/channel-funding',
      title: 'E2E Channel Funding',
    },
  });
  await insertItem(podcastChannelId, {
    idText: 'e2eFundItm001',
    guidSlug: 'item-funding',
    title: 'E2E Item Funding Episode',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
    feedUrl: FEED_URL,
    funding: {
      url: 'https://e2e-seed-podcast.example/item-funding',
      title: 'E2E Item Funding',
    },
  });
  await insertItem(podcastChannelId, {
    idText: 'e2eFundChIt01',
    guidSlug: 'channel-funding',
    title: 'E2E Channel Funding Episode',
    enclosureUrl: E2E_PODCAST_SHORT_ENCLOSURE_URL,
    feedUrl: FEED_URL,
  });

  const albumChannelId = await insertChannel({
    feedUrl: ALBUM_FEED_URL,
    feedPiId: ALBUM_FEED_PI_ID,
    idText: 'e2eFundAlbm01',
    mediumValue: 'music',
    title: 'E2E Funding Album',
    funding: {
      url: 'https://e2e-seed-music.example/channel-funding',
      title: 'E2E Album Funding',
    },
  });
  await insertItem(albumChannelId, {
    idText: 'e2eFundTrk001',
    guidSlug: 'track-funding',
    title: 'E2E Funding Track',
    enclosureUrl: E2E_MUSIC_TRACK_ONE_ENCLOSURE_URL,
    feedUrl: ALBUM_FEED_URL,
    funding: {
      url: 'https://e2e-seed-music.example/item-funding',
      title: 'E2E Track Funding',
    },
  });

  console.log(
    `Seeded funding fixtures (${podcastChannelId}, ${albumChannelId}; items e2eFundItm001, e2eFundChIt01, e2eFundTrk001)`
  );
}

async function main() {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
  const invitePlaceholderPasswordHash = await bcrypt.hash(crypto.randomUUID(), 10);

  const client = new pg.Client({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
  });

  await client.connect();
  console.log(`Connected to ${DB_NAME} on ${DB_HOST}:${DB_PORT}`);

  await seedBillingTestCheckout(client);
  const accountId = await resolveSeedAccountId(client, passwordHash, invitePlaceholderPasswordHash);
  await clearOpmlImportKeyvalState(accountId);
  await clearPlaybackKeyvalState(accountId);
  await seedMediaPlayerAndEmbedFixtures(client, accountId);
  await seedFundingFixtures(client);
  await seedBoostEpisodeChannelFixture(client, accountId);
  await seedDirectoryMatchChannel(client);
  await seedPodcasting20CarryoverChannel(client);
  await seedRemoteStubListFixtures(client);
  await seedMergedChannelRedirect(client);
  await seedRemovedContentFixtures(client, accountId);
  await seedTasteProfileFixtures(client);
  await seedRemoteItemStubFixtures(client);
  await seedPerfVolumeFixtures(client);

  await client.end();
  console.log('Web E2E seed complete.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
