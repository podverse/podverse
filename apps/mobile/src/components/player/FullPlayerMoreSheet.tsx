import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { MoreMenuSection } from '../primitives/MoreMenu';
import { MoreMenu } from '../primitives/MoreMenu';

type FullPlayerMoreSheetProps = {
  canTogglePlayed: boolean;
  canToggleSubscription: boolean;
  isMarkedPlayed: boolean;
  isMarkingPlayed: boolean;
  isSubscribed: boolean;
  onCancel: () => void;
  onTogglePlayed: () => void;
  onToggleSubscription: () => void;
  visible: boolean;
};

export function FullPlayerMoreSheet({
  canTogglePlayed,
  canToggleSubscription,
  isMarkedPlayed,
  isMarkingPlayed,
  isSubscribed,
  onCancel,
  onTogglePlayed,
  onToggleSubscription,
  visible,
}: FullPlayerMoreSheetProps) {
  const { t } = useTranslation();

  const sections = useMemo<MoreMenuSection[]>(
    () => [
      {
        items: [
          ...(canToggleSubscription
            ? [
                {
                  key: 'subscription',
                  label: isSubscribed ? t('features.unsubscribe') : t('features.subscribe'),
                  onPress: onToggleSubscription,
                  testID: 'full-player-more-subscription',
                },
              ]
            : []),
          ...(canTogglePlayed
            ? [
                {
                  key: 'mark-played',
                  disabled: isMarkingPlayed,
                  label: isMarkedPlayed
                    ? t('features.history.mark_as_unplayed')
                    : t('features.history.mark_as_played'),
                  onPress: onTogglePlayed,
                  testID: 'full-player-more-mark-played',
                },
              ]
            : []),
        ],
        key: 'actions',
      },
    ],
    [
      canTogglePlayed,
      canToggleSubscription,
      isMarkedPlayed,
      isMarkingPlayed,
      isSubscribed,
      onTogglePlayed,
      onToggleSubscription,
      t,
    ]
  );

  return (
    <MoreMenu
      cancelLabel={t('misc.cancel')}
      onCancel={onCancel}
      sections={sections}
      testID="full-player-more-sheet"
      visible={visible}
    />
  );
}
