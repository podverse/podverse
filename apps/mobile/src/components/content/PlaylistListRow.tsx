import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { DTOPlaylist } from '@podverse/helpers';
import { formatPlaylistTagLine } from '@podverse/helpers/playlistTagLine';

import { bindTranslate } from '../../i18n/bindTranslate';
import { formatPlaylistRowSubtitle, playlistCreatorLabel } from '../../lib/rows/catalogRowCopy';
import { LIST_ROW_ACTION_ICON_SIZE } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { ListRow } from '../primitives/ListRow';

export type PlaylistListRowProps = {
  /** A tap is in flight. The row ignores further presses. */
  busy?: boolean;
  /** When set, the row is a toggle and shows a check while the resource is in the playlist. */
  checked?: boolean;
  onPress?: () => void;
  playlist: DTOPlaylist;
  /** Public and followed lists name the owner. Owned lists do not. */
  showCreator: boolean;
  testID?: string;
};

const createStyles = ({ styles: themeStyles }: ThemedStylesTheme) => ({
  row: {
    borderTopColor: themeStyles.border.borderColor,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

/**
 * Text-only playlist catalog row. Matches web `ListPlaylistRow`: title, item count, optional
 * description, optional creator, and an optional single-line tag list. Playlist DTOs have no
 * artwork.
 */
export const PlaylistListRow = memo(function PlaylistListRow({
  busy,
  checked,
  onPress,
  playlist,
  showCreator,
  testID,
}: PlaylistListRowProps) {
  const { t } = useTranslation();
  const { styles: themeStyles } = useTheme();
  const styles = useThemedStyles(createStyles);
  const title = playlist.title?.trim() || playlist.id_text;
  const translate = bindTranslate(t);
  const subtitle = formatPlaylistRowSubtitle(playlist, translate);
  const creator = showCreator ? playlistCreatorLabel(playlist, translate) : undefined;
  const tagLine = formatPlaylistTagLine(playlist.tags);
  const check =
    checked === true ? (
      <View accessibilityElementsHidden importantForAccessibility="no">
        <Ionicons
          color={themeStyles.buttonPrimary.backgroundColor}
          name="checkmark"
          size={LIST_ROW_ACTION_ICON_SIZE}
        />
      </View>
    ) : null;

  return (
    <View style={styles.row}>
      <ListRow
        busy={busy}
        checked={checked}
        footer={tagLine === null ? undefined : tagLine}
        footerTestID={testID !== undefined && tagLine !== null ? `${testID}-tags` : undefined}
        meta={creator}
        metaTestID={testID === undefined ? undefined : `${testID}-creator`}
        onPress={onPress}
        subtitle={subtitle}
        subtitleNumberOfLines={1}
        subtitleTestID={testID === undefined ? undefined : `${testID}-subtitle`}
        testID={testID}
        title={title}
        trailing={check === null ? undefined : check}
      />
    </View>
  );
});
