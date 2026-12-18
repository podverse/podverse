'use client';

import { useEffect } from 'react';

import { useMediaPlayer } from '../../contexts/MediaPlayer';
import { useMediaPlayerVideo } from '../../contexts/MediaPlayerVideo';
import { isNonLiveVideoPlaying } from '../../utils/mediaPlayer/isNonLiveVideoPlaying';

import styles from '../../styles/components/Clip/ClipForm.module.scss';

export function ClipFormVideo() {
  const { mpAddByRSSMediaSource, mpEnclosureSelectedParams, mpItem, mpItemLabeledItemEnclosures } =
    useMediaPlayer();
  const { setClipFormVideoTarget, setVideoLocation, videoLocation } = useMediaPlayerVideo();
  const isVideoPlaying = isNonLiveVideoPlaying({
    mpAddByRSS: mpAddByRSSMediaSource,
    mpEnclosureSelectedParams,
    mpItem,
    mpItemLabeledItemEnclosures,
  });

  useEffect(() => {
    if (!isVideoPlaying) {
      return;
    }
    setVideoLocation('clip-form');
    return () => {
      setClipFormVideoTarget(null);
      setVideoLocation('floating');
    };
  }, [isVideoPlaying, setClipFormVideoTarget, setVideoLocation]);

  if (!isVideoPlaying || videoLocation === 'full-modal') {
    return null;
  }

  return (
    <div
      className={styles.clipFormVideo}
      data-testid="clip-form-video"
      ref={setClipFormVideoTarget}
    />
  );
}
