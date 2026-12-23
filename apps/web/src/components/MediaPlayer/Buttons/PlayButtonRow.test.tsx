import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DTOItem } from '@podverse/helpers';

import { makeClip, makeItem } from '../../../test/dtoFixtures';
import { PlayButtonRow } from './PlayButtonRow';

const { mediaPlayerState } = vi.hoisted(() => {
  const mediaPlayerState: {
    mpAddByRSS: null;
    mpClip: null;
    mpDuration: number;
    mpIsPlaying: boolean;
    mpItem: DTOItem | null;
    mpItemChapter: null;
    mpItemSoundbite: null;
  } = {
    mpAddByRSS: null,
    mpClip: null,
    mpDuration: 100,
    mpIsPlaying: false,
    mpItem: null,
    mpItemChapter: null,
    mpItemSoundbite: null,
  };
  return { mediaPlayerState };
});

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('../../../contexts/MediaPlayer', () => ({
  useMediaPlayer: () => mediaPlayerState,
}));

vi.mock('../../../contexts/MediaPlayerCurrentTime', () => ({
  useMediaPlayerCurrentTime: () => ({ mpCurrentTime: 10 }),
}));

vi.mock('../../../hooks/useRemoteRowPlayback', () => ({
  useRemoteRowPlayback: () => ({ isPlaying: false, showsProgress: false }),
}));

// PlayButtonRow reads id_text for the now-playing match and live_item for the livestream guard.
const item = makeItem({
  id: 7,
  id_text: 'ep-7',
  live_item: null,
});

describe('PlayButtonRow completed', () => {
  afterEach(() => {
    cleanup();
    mediaPlayerState.mpItem = null;
    mediaPlayerState.mpIsPlaying = false;
  });

  it('renders the played check before the progress bar when the row is completed and playing', () => {
    mediaPlayerState.mpItem = item;
    mediaPlayerState.mpIsPlaying = true;

    render(
      <PlayButtonRow
        beforeProgress={<span>time</span>}
        completed
        item={item}
        onClick={() => undefined}
      />
    );

    const check = screen.getByTestId('play-button-row-completed');
    const progress = screen.getByTestId('play-button-row-progress');
    const meta = screen.getByTestId('play-button-row-meta');

    expect(check.getAttribute('aria-label')).toBe('history.played');
    expect(check.compareDocumentPosition(progress) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(meta.compareDocumentPosition(check) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  it('renders neither the check nor the progress bar when the row is not completed and idle', () => {
    render(<PlayButtonRow completed={false} item={item} onClick={() => undefined} />);

    expect(screen.queryByTestId('play-button-row-completed')).toBeNull();
    expect(screen.queryByTestId('play-button-row-progress')).toBeNull();
  });

  it('renders the saved bar when the episode is idle and has a listen position', () => {
    render(
      <PlayButtonRow
        completed={false}
        item={item}
        onClick={() => undefined}
        savedProgressRatio={0.4}
      />
    );

    expect(screen.queryByTestId('play-button-row-completed')).toBeNull();
    const progress = screen.getByTestId('play-button-row-progress');
    const fill = progress.firstElementChild;
    expect(fill).toBeInstanceOf(HTMLElement);
    if (fill instanceof HTMLElement) {
      expect(fill.style.width).toBe('40%');
    }
  });

  it('renders only the played check when a finished episode has no position', () => {
    render(
      <PlayButtonRow completed item={item} onClick={() => undefined} savedProgressRatio={null} />
    );

    expect(screen.getByTestId('play-button-row-completed')).toBeTruthy();
    expect(screen.queryByTestId('play-button-row-progress')).toBeNull();
  });

  it('keeps the played check beside a new bar after a finished episode is played again', () => {
    render(
      <PlayButtonRow completed item={item} onClick={() => undefined} savedProgressRatio={0.25} />
    );

    const check = screen.getByTestId('play-button-row-completed');
    const progress = screen.getByTestId('play-button-row-progress');
    expect(check.compareDocumentPosition(progress) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  it('ignores a saved ratio on a clip row', () => {
    render(
      <PlayButtonRow
        clip={makeClip({ id_text: 'clip-1' })}
        item={item}
        onClick={() => undefined}
        savedProgressRatio={0.4}
      />
    );

    expect(screen.queryByTestId('play-button-row-progress')).toBeNull();
  });

  it('omits the play control for an informational row while keeping its metadata', () => {
    const onClick = vi.fn();
    mediaPlayerState.mpItem = item;
    mediaPlayerState.mpIsPlaying = true;

    render(
      <PlayButtonRow
        beforeProgress={<span>time</span>}
        completed
        item={item}
        onClick={onClick}
        showPlayButton={false}
      />
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByTestId('play-button-row-completed')).toBeTruthy();
    expect(screen.getByTestId('play-button-row-progress')).toBeTruthy();
  });
});
