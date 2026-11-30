import { StyleSheet, View } from 'react-native';

import { PodverseVideoSurfaceView } from '../../../modules/podverse-media-engine';
import { usePlaybackSession } from '../../playback/PlaybackProvider';
import {
  useActiveNowPlayingChapter,
  useNowPlayingChapters,
} from '../../playback/useNowPlayingChapters';
import { MINI_PLAYER_ARTWORK_SIZE } from '../../theme/screenLayout';
import { PlayerArtwork } from './PlayerArtwork';

type MiniPlayerArtworkProps = {
  accessibilityLabel: string;
};

/** Mini-player artwork with optional chapter image swap. Isolated for playhead-driven chapter art. */
export function MiniPlayerArtwork({ accessibilityLabel }: MiniPlayerArtworkProps) {
  const { activeTarget, nowPlaying } = usePlaybackSession();
  const { chapters } = useNowPlayingChapters();
  const activeChapter = useActiveNowPlayingChapter(chapters);

  if (nowPlaying === null || activeTarget === null) {
    return null;
  }

  return (
    <View style={styles.videoSurface} testID="mini-player-video-surface">
      <PlayerArtwork
        accessibilityLabel={accessibilityLabel}
        activeChapter={activeChapter}
        chapters={chapters}
        nowPlaying={nowPlaying}
        opensViewer={false}
        role="list"
        style={styles.artwork}
        target={activeTarget}
      />
      <PodverseVideoSurfaceView style={StyleSheet.absoluteFill} targetId="mini" />
    </View>
  );
}

const styles = StyleSheet.create({
  artwork: {
    height: MINI_PLAYER_ARTWORK_SIZE,
    width: MINI_PLAYER_ARTWORK_SIZE,
  },
  videoSurface: {
    height: MINI_PLAYER_ARTWORK_SIZE,
    width: MINI_PLAYER_ARTWORK_SIZE,
  },
});
