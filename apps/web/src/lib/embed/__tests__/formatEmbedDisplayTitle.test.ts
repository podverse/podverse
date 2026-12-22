import { describe, expect, it } from 'vitest';

import { makeChannel, makeChapter, makeClip, makeItem } from '../../../test/dtoFixtures';
import type { EmbedSingleResourcePayload } from '../fetchEmbedSingleResource';
import { formatEmbedDisplayTitle } from '../formatEmbedDisplayTitle';

const basePayload = (): EmbedSingleResourcePayload => ({
  channel: makeChannel({ id: 1, id_text: 'ch', title: 'Channel' }),
  item: makeItem({ id: 1, id_text: 'item', title: 'Episode Title' }),
  clip: null,
  itemChapter: null,
  itemSoundbite: null,
});

describe('formatEmbedDisplayTitle', () => {
  it('appends chapter title to item title with em dash', () => {
    const resource = basePayload();
    resource.itemChapter = makeChapter({
      id_text: 'chap',
      title: 'Chapter One',
    });

    expect(formatEmbedDisplayTitle(resource)).toBe('Episode Title — Chapter One');
  });

  it('uses clip title when present', () => {
    const resource = basePayload();
    resource.clip = makeClip({ id_text: 'clip', title: 'Clip Title' });

    expect(formatEmbedDisplayTitle(resource)).toBe('Clip Title');
  });
});
