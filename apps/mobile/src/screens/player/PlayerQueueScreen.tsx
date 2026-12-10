import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { HeaderBarChrome } from '../../components/screen/HeaderBarChrome';
import {
  SlideUpDismissGesture,
  useResetSlideUpDismissPop,
} from '../../navigation/SlideUpDismissGesture';
import { beginSlideUpDismissPop } from '../../navigation/slideUpScreen';
import {
  isBannerNotificationVisible,
  subscribeBannerNotificationQueue,
} from '../../notifications/bannerNotificationStore';
import { useTheme } from '../../theme/useTheme';
import { QueueScreenBody } from '../library/LibraryQueueScreen';

type PlayerQueueParamList = {
  PlayerQueue: undefined;
};

type PlayerQueueScreenProps = NativeStackScreenProps<PlayerQueueParamList, 'PlayerQueue'>;

/**
 * Queue opened from the full player. The same list as My Library's Queue, on a card that slides
 * up over the player and dismisses back to it.
 */
export function PlayerQueueScreen({ navigation }: PlayerQueueScreenProps) {
  const { t } = useTranslation();
  const { styles: themeStyles } = useTheme();
  const bannerVisible = useSyncExternalStore(
    subscribeBannerNotificationQueue,
    isBannerNotificationVisible
  );
  const styles = useMemo(
    () =>
      StyleSheet.create({
        screen: {
          backgroundColor: themeStyles.screen.backgroundColor,
          flex: 1,
        },
      }),
    [themeStyles]
  );
  const dismissFromDrag = useCallback(() => {
    beginSlideUpDismissPop('PlayerQueue', navigation.setOptions);
    navigation.goBack();
  }, [navigation]);
  useResetSlideUpDismissPop('PlayerQueue');

  return (
    <SlideUpDismissGesture
      active={!bannerVisible}
      enabled={Platform.OS === 'android' && !bannerVisible}
      onDismiss={dismissFromDrag}
    >
      <View style={styles.screen} testID="player-queue-screen">
        <HeaderBarChrome
          backAccessibilityLabel={t('misc.dismiss')}
          backIcon="chevron-down"
          backTestID="player-queue-dismiss"
          onBack={() => {
            navigation.goBack();
          }}
          title={t('features.queue.queue')}
        />
        <QueueScreenBody />
      </View>
    </SlideUpDismissGesture>
  );
}
