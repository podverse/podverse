import { describe, expect, it } from 'vitest';

import { advanceCoverAttempt, coverImagePhase, normalizeArtworkUrls } from './coverImageDisplay';

describe('normalizeArtworkUrls', () => {
  it('drops blanks and repeats and keeps the first order', () => {
    expect(normalizeArtworkUrls([' list ', null, '', 'list', ' hero ', undefined, 'hero'])).toEqual(
      ['list', 'hero']
    );
  });
});

describe('coverImagePhase', () => {
  it('stays blank while a URL may still arrive', () => {
    expect(coverImagePhase({ attemptIndex: 0, pending: true, shownUrl: null, urls: [] })).toEqual({
      kind: 'blank',
    });
  });

  it('uses the placeholder only when the lookup is finished and nothing loaded', () => {
    expect(coverImagePhase({ attemptIndex: 0, pending: false, shownUrl: null, urls: [] })).toEqual({
      kind: 'placeholder',
    });
    expect(
      coverImagePhase({
        attemptIndex: 2,
        pending: false,
        shownUrl: null,
        urls: ['a', 'b'],
      })
    ).toEqual({ kind: 'placeholder' });
  });

  it('reports the in-flight URL before anything has loaded', () => {
    expect(
      coverImagePhase({ attemptIndex: 0, pending: false, shownUrl: null, urls: ['list', 'hero'] })
    ).toEqual({ kind: 'image', shownUrl: null, url: 'list' });
  });

  it('keeps a loaded file while a later file is in flight', () => {
    expect(
      coverImagePhase({
        attemptIndex: 1,
        pending: false,
        shownUrl: 'list',
        urls: ['list', 'hero'],
      })
    ).toEqual({ kind: 'image', shownUrl: 'list', url: 'hero' });
  });

  it('keeps the loaded file after every later URL has failed', () => {
    expect(
      coverImagePhase({
        attemptIndex: 2,
        pending: false,
        shownUrl: 'list',
        urls: ['list', 'hero'],
      })
    ).toEqual({ kind: 'image', shownUrl: 'list', url: 'list' });
  });
});

describe('advanceCoverAttempt', () => {
  it('tries the next URL after a failure', () => {
    expect(
      advanceCoverAttempt({ event: 'error', index: 0, trySharperUrls: false, urlCount: 3 })
    ).toBe(1);
  });

  it('stops after a success when later URLs are fallbacks', () => {
    expect(
      advanceCoverAttempt({ event: 'load', index: 0, trySharperUrls: false, urlCount: 3 })
    ).toBe(3);
  });

  it('continues after a success when a larger file should replace the current one', () => {
    expect(
      advanceCoverAttempt({ event: 'load', index: 0, trySharperUrls: true, urlCount: 2 })
    ).toBe(1);
  });

  it('stops a success at the end of the same-picture prefix', () => {
    expect(
      advanceCoverAttempt({
        event: 'load',
        index: 1,
        sharpenCount: 2,
        trySharperUrls: true,
        urlCount: 3,
      })
    ).toBe(3);
  });

  it('still tries the next URL after an error inside the prefix', () => {
    expect(
      advanceCoverAttempt({
        event: 'error',
        index: 1,
        sharpenCount: 2,
        trySharperUrls: true,
        urlCount: 3,
      })
    ).toBe(2);
  });
});
