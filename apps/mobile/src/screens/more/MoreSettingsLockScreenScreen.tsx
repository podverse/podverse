import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { nativePlaybackBridge } from '../../bridge/nativePlaybackBridge';
import { OptionListScreen } from '../../components/form';
import type { LockScreenPodcastControls } from '../../playback/lockScreenControls';
import {
  DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS,
  LOCK_SCREEN_PODCAST_CONTROLS,
  lockScreenPodcastControlsLabelKey,
} from '../../playback/lockScreenControls';
import {
  readLockScreenPodcastControlsPref,
  writeLockScreenPodcastControlsPref,
} from '../../prefs/lockScreenControlsPref';

export function MoreSettingsLockScreenScreen() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<LockScreenPodcastControls>(DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS);

  useEffect(() => {
    let isMounted = true;
    void readLockScreenPodcastControlsPref().then((stored) => {
      if (isMounted) {
        setMode(stored);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const options = useMemo(
    () =>
      LOCK_SCREEN_PODCAST_CONTROLS.map((choice) => ({
        label: t(lockScreenPodcastControlsLabelKey(choice)),
        testID: `more-settings-lock-screen-${choice}`,
        value: choice,
      })),
    [t]
  );

  const handleSelect = useCallback(
    (next: LockScreenPodcastControls) => {
      const previous = mode;
      setMode(next);
      void writeLockScreenPodcastControlsPref(next)
        .then(() => {
          nativePlaybackBridge.setLockScreenPodcastMode(next);
        })
        .catch(() => {
          setMode(previous);
        });
    },
    [mode]
  );

  return (
    <OptionListScreen
      onSelect={handleSelect}
      options={options}
      testID="more-settings-lock-screen-screen"
      value={mode}
    />
  );
}
