import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { MediaTypePreference } from '@podverse/helpers';

import { useAuth } from '../../auth/AuthProvider';
import { syncPlaybackPreferenceToAccount } from '../../auth/syncAccountPrefs';
import { OptionChipGroup, SettingsOptionNavRow, SettingsSwitchRow } from '../../components/form';
import { Card } from '../../components/primitives/Card';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import type { LockScreenPodcastControls } from '../../playback/lockScreenControls';
import {
  DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS,
  lockScreenPodcastControlsLabelKey,
} from '../../playback/lockScreenControls';
import {
  readAutoQueuePrefs,
  writeAutoQueueRandomPref,
  writeAutoQueueRepeatPref,
} from '../../prefs/autoQueuePrefs';
import { readLockScreenPodcastControlsPref } from '../../prefs/lockScreenControlsPref';
import {
  DEFAULT_PLAYBACK_MEDIA_TYPE,
  readPlaybackMediaTypePref,
  writePlaybackMediaTypePref,
} from '../../prefs/preferredMediaType';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

const PLAYBACK_MEDIA_OPTIONS: readonly MediaTypePreference[] = ['video', 'audio'];

export function MoreSettingsPlaybackScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { accessToken, clearSession, refreshToken, setAccount, setTokens } = useAuth();
  const { styles: themeStyles, tokens } = useTheme();
  const [playbackMediaType, setPlaybackMediaType] = useState<MediaTypePreference>(
    DEFAULT_PLAYBACK_MEDIA_TYPE
  );
  const [autoQueueRandom, setAutoQueueRandom] = useState<boolean>(false);
  const [autoQueueRepeat, setAutoQueueRepeat] = useState<boolean>(false);
  const [lockScreenControls, setLockScreenControls] = useState<LockScreenPodcastControls>(
    DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS
  );
  const [errorMessageKey, setErrorMessageKey] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      const [storedPlaybackMediaType, autoQueuePrefs] = await Promise.all([
        readPlaybackMediaTypePref(),
        readAutoQueuePrefs(),
      ]);

      if (!isMounted) {
        return;
      }

      setPlaybackMediaType(storedPlaybackMediaType);
      setAutoQueueRandom(autoQueuePrefs.random);
      setAutoQueueRepeat(autoQueuePrefs.repeat);
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      void readLockScreenPodcastControlsPref().then((stored) => {
        if (isMounted) {
          setLockScreenControls(stored);
        }
      });
      return () => {
        isMounted = false;
      };
    }, [])
  );

  const handlePlaybackMediaTypeChange = useCallback(
    async (mediaType: MediaTypePreference) => {
      setErrorMessageKey(null);
      setPlaybackMediaType(mediaType);
      try {
        await writePlaybackMediaTypePref(mediaType);
        await syncPlaybackPreferenceToAccount({
          auth: { accessToken, clearSession, refreshToken, setTokens },
          preferredMediaType: mediaType,
          setAccount,
        });
      } catch {
        setErrorMessageKey('errors.generic');
      }
    },
    [accessToken, clearSession, refreshToken, setAccount, setTokens]
  );

  const handleAutoQueueRandomToggle = useCallback(async (enabled: boolean) => {
    setAutoQueueRandom(enabled);
    await writeAutoQueueRandomPref(enabled);
  }, []);

  const handleAutoQueueRepeatToggle = useCallback(async (enabled: boolean) => {
    setAutoQueueRepeat(enabled);
    await writeAutoQueueRepeatPref(enabled);
  }, []);

  const playbackMediaOptions = useMemo(
    () =>
      PLAYBACK_MEDIA_OPTIONS.map((mediaTypeOption) => ({
        label: t(`settings.preferred_media_type.${mediaTypeOption}`),
        testID: `more-settings-playback-${mediaTypeOption}`,
        value: mediaTypeOption,
      })),
    [t]
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        cardHeading: {
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.lg,
        },
        cardStack: {
          gap: settingsCardGap(tokens.spacing),
        },
        packedCard: {
          gap: settingsCardInnerGap(tokens.spacing),
          padding: tokens.spacing.lg,
        },
        sectionDescription: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
        },
        sectionHeading: {
          color: themeStyles.textPrimary.color,
          fontSize: 16,
          fontWeight: '700',
        },
        warningText: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          marginTop: tokens.spacing.sm,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <MobileScreenContainer testID="more-settings-playback-screen">
      <View style={styles.cardStack}>
        <Card padded={false} testID="more-settings-playback-card">
          <View style={styles.packedCard}>
            <Text style={styles.sectionHeading}>{t('settings.preferred_media_type.label')}</Text>
            <Text style={styles.sectionDescription}>
              {t('settings.preferred_media_type.description')}
            </Text>
            <OptionChipGroup
              onChange={(mediaType) => {
                void handlePlaybackMediaTypeChange(mediaType);
              }}
              options={playbackMediaOptions}
              testID="more-settings-playback-chips"
              value={playbackMediaType}
            />
          </View>
        </Card>

        <Card padded={false} testID="more-settings-lock-screen-card">
          <View style={styles.packedCard}>
            <SettingsOptionNavRow
              description={t('settings.lock_screen.description')}
              onPress={() => {
                navigation.navigate(MORE_STACK_ROUTES.MoreSettingsLockScreen);
              }}
              testID="more-settings-lock-screen-select"
              title={t('settings.lock_screen.label')}
              valueLabel={t(lockScreenPodcastControlsLabelKey(lockScreenControls))}
            />
          </View>
        </Card>

        <Card padded={false} testID="more-settings-auto-queue-card">
          <Text style={[styles.sectionHeading, styles.cardHeading]}>
            {t('media_player.auto_queue')}
          </Text>
          <SettingsSwitchRow
            onValueChange={(nextValue) => {
              void handleAutoQueueRandomToggle(nextValue);
            }}
            testID="more-settings-auto-queue-random"
            title={t('media_player.shuffle.toggle_shuffle')}
            value={autoQueueRandom}
          />
          <SettingsSwitchRow
            onValueChange={(nextValue) => {
              void handleAutoQueueRepeatToggle(nextValue);
            }}
            testID="more-settings-auto-queue-repeat"
            title={t('media_player.repeat.toggle_repeat')}
            value={autoQueueRepeat}
          />
        </Card>

        {errorMessageKey !== null ? (
          <Text style={styles.warningText} testID="more-settings-error">
            {t(errorMessageKey)}
          </Text>
        ) : null}
      </View>
    </MobileScreenContainer>
  );
}
