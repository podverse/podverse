import { describe, expect, it } from 'vitest';

import { routeNameUnderSlideUpCard, slideUpEnterMotion } from './slideUpScreen';

describe('slideUpEnterMotion', () => {
  it('covers when the card opens over the tab shell', () => {
    expect(slideUpEnterMotion(undefined)).toBe('cover');
    expect(slideUpEnterMotion('MainTabs')).toBe('cover');
  });

  it('overlays when the card opens over a slide-up card', () => {
    expect(slideUpEnterMotion('FullPlayer')).toBe('overlay');
    expect(slideUpEnterMotion('MakeClip')).toBe('overlay');
    expect(slideUpEnterMotion('PlayerQueue')).toBe('overlay');
    expect(slideUpEnterMotion('ImageViewer')).toBe('overlay');
    expect(slideUpEnterMotion('NotificationsInbox')).toBe('overlay');
    expect(slideUpEnterMotion('Search')).toBe('overlay');
    expect(slideUpEnterMotion('V4ContinueMigration')).toBe('overlay');
  });
});

describe('routeNameUnderSlideUpCard', () => {
  it('reads the route under the focused card', () => {
    expect(
      routeNameUnderSlideUpCard({
        getState: () => ({
          index: 2,
          routes: [{ name: 'MainTabs' }, { name: 'FullPlayer' }, { name: 'MakeClip' }],
        }),
      })
    ).toBe('FullPlayer');
  });

  it('returns undefined when nothing is under the card', () => {
    expect(routeNameUnderSlideUpCard(undefined)).toBeUndefined();
    expect(
      routeNameUnderSlideUpCard({
        getState: () => ({ index: 0, routes: [{ name: 'MainTabs' }] }),
      })
    ).toBeUndefined();
  });
});
