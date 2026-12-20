import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { PlayerSourceGlyph } from '@podverse/helpers/item/itemEnclosure';

import { usePlaybackDeviceSwitchVisible } from '../../playback/crossDevice/useCrossDevicePlayerDisplay';
import {
  FULL_PLAYER_SPEED_LABEL_SIZE,
  FULL_PLAYER_UTILITY_ICON_SIZE,
  FULL_PLAYER_UTILITY_ROW_HEIGHT,
} from '../../screens/player/fullPlayerLayout';
import { useTheme } from '../../theme/useTheme';
import { Button } from '../primitives/Button';
import type { FullPlayerUtilityMode, FullPlayerUtilitySlot } from './fullPlayerUtilitySlots';
import { resolveFullPlayerUtilitySlots } from './fullPlayerUtilitySlots';
import { PlaybackDeviceButton } from './PlaybackDeviceButton';

type FullPlayerUtilityRowProps = {
  /** Music swaps the speed control for shuffle and repeat; it always plays at 1x. */
  isMusicNowPlaying: boolean;
  /**
   * `local` is this phone's player. `remote` keeps speed and the device button.
   * `remoteLive` keeps the device button.
   */
  mode?: FullPlayerUtilityMode;
  isRepeatEnabled: boolean;
  isShuffleEnabled: boolean;
  onOpenMore: () => void;
  onOpenSleepTimer: () => void;
  onOpenSource: () => void;
  onOpenSpeed: () => void;
  onToggleRepeat: () => void;
  onToggleShuffle: () => void;
  playbackRate: number;
  /** True when the playing item has more than one labeled enclosure. Remote rows ignore it. */
  showSource: boolean;
  sourceGlyph: PlayerSourceGlyph;
};

const formatRate = (rate: number): string => {
  if (rate % 1 === 0) {
    return `${Math.round(rate)}x`;
  }
  return `${rate.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}x`;
};

/**
 * Secondary player controls in equal-width slots on one centerline. The local row is sleep,
 * source when the item has more than one labeled enclosure, then speed (shuffle and repeat
 * for music), then the device button when two or more devices are connected, then More.
 * The rate reads as plain text so it never competes with the transport circle above it.
 * Music always plays at 1x. While another device plays, the row keeps speed (except a
 * livestream) and the device button. Showing or hiding a slot changes the slot widths only;
 * the row height stays fixed, including when it renders no slot.
 */
export function FullPlayerUtilityRow({
  isMusicNowPlaying,
  isRepeatEnabled,
  isShuffleEnabled,
  mode = 'local',
  onOpenMore,
  onOpenSleepTimer,
  onOpenSource,
  onOpenSpeed,
  onToggleRepeat,
  onToggleShuffle,
  playbackRate,
  showSource,
  sourceGlyph,
}: FullPlayerUtilityRowProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const showDeviceSlot = usePlaybackDeviceSwitchVisible();
  const iconColor = tokens.button.secondaryColor;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        row: {
          alignItems: 'center',
          flexDirection: 'row',
          height: FULL_PLAYER_UTILITY_ROW_HEIGHT,
          width: '100%',
        },
        slot: {
          alignItems: 'center',
          flex: 1,
          flexDirection: 'row',
          justifyContent: 'center',
        },
        speedLabel: {
          color: tokens.button.secondaryColor,
          fontSize: FULL_PLAYER_SPEED_LABEL_SIZE,
          fontWeight: '600',
          lineHeight: FULL_PLAYER_SPEED_LABEL_SIZE + 4,
        },
      }),
    [tokens.button.secondaryColor]
  );

  const rateLabel = formatRate(playbackRate);
  const slots = resolveFullPlayerUtilitySlots({
    isMusicNowPlaying,
    mode,
    showDevice: showDeviceSlot,
    showSource,
  });

  const renderSlot = (slot: FullPlayerUtilitySlot) => {
    switch (slot) {
      case 'sleep':
        return (
          <View key={slot} style={styles.slot}>
            <Button
              accessibilityLabel={t('media_player.sleep_timer.sleep_timer')}
              icon={
                <Ionicons
                  color={iconColor}
                  name="moon-outline"
                  size={FULL_PLAYER_UTILITY_ICON_SIZE}
                />
              }
              iconOnly
              label={t('media_player.sleep_timer.sleep_timer')}
              onPress={onOpenSleepTimer}
              size="lg"
              testID="full-player-sleep-timer"
              variant="ghost"
            />
          </View>
        );
      case 'source':
        return (
          <View key={slot} style={styles.slot}>
            <Button
              accessibilityLabel={t('media.enclosure_modality.select_source')}
              icon={
                <FontAwesome6
                  color={iconColor}
                  name={sourceGlyph === 'video' ? 'video' : 'wave-square'}
                  size={FULL_PLAYER_UTILITY_ICON_SIZE}
                  solid
                />
              }
              iconOnly
              label={t('media.enclosure_modality.select_source')}
              onPress={onOpenSource}
              size="lg"
              testID="full-player-source"
              variant="ghost"
            />
          </View>
        );
      case 'speed':
        return (
          <View key={slot} style={styles.slot}>
            <Button
              accessibilityLabel={t('media_player.playback_speed.playback_speed_with_value', {
                speed: rateLabel,
              })}
              icon={<Text style={styles.speedLabel}>{rateLabel}</Text>}
              iconOnly
              label={rateLabel}
              onPress={onOpenSpeed}
              size="lg"
              testID="full-player-speed"
              variant="ghost"
            />
          </View>
        );
      case 'shuffle':
        return (
          <View key={slot} style={styles.slot}>
            <Button
              accessibilityLabel={t('media_player.shuffle.toggle_shuffle')}
              icon={
                <Ionicons
                  color={iconColor}
                  name={isShuffleEnabled ? 'shuffle' : 'shuffle-outline'}
                  size={FULL_PLAYER_UTILITY_ICON_SIZE}
                />
              }
              iconOnly
              label={t('media_player.shuffle.toggle_shuffle')}
              onPress={onToggleShuffle}
              size="lg"
              testID="full-player-shuffle"
              variant={isShuffleEnabled ? 'secondary' : 'ghost'}
            />
          </View>
        );
      case 'repeat':
        return (
          <View key={slot} style={styles.slot}>
            <Button
              accessibilityLabel={t('media_player.repeat.toggle_repeat')}
              icon={
                <Ionicons
                  color={iconColor}
                  name={isRepeatEnabled ? 'repeat' : 'repeat-outline'}
                  size={FULL_PLAYER_UTILITY_ICON_SIZE}
                />
              }
              iconOnly
              label={t('media_player.repeat.toggle_repeat')}
              onPress={onToggleRepeat}
              size="lg"
              testID="full-player-repeat"
              variant={isRepeatEnabled ? 'secondary' : 'ghost'}
            />
          </View>
        );
      case 'device':
        return (
          <View key={slot} style={styles.slot}>
            <PlaybackDeviceButton testID="full-player-devices" />
          </View>
        );
      case 'more':
        return (
          <View key={slot} style={styles.slot}>
            <Button
              accessibilityLabel={t('media.more_options')}
              icon={
                <Ionicons
                  color={iconColor}
                  name="ellipsis-horizontal"
                  size={FULL_PLAYER_UTILITY_ICON_SIZE}
                />
              }
              iconOnly
              label={t('media.more_options')}
              onPress={onOpenMore}
              size="lg"
              testID="full-player-more"
              variant="ghost"
            />
          </View>
        );
      default: {
        const unreachable: never = slot;
        return unreachable;
      }
    }
  };

  return (
    <View style={styles.row} testID="full-player-utility-row">
      {slots.map((slot) => renderSlot(slot))}
    </View>
  );
}
