import { StyleSheet, View } from 'react-native';

import { LIST_ROW_ARTWORK_SIZE } from '../../theme/screenLayout';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { CoverImage, ListRow } from '../primitives';

const artworkStyle = StyleSheet.create({
  frame: {
    height: LIST_ROW_ARTWORK_SIZE,
    width: LIST_ROW_ARTWORK_SIZE,
  },
}).frame;

type PersonListRowProps = {
  /** Public shows this person appears on, already joined for one line. */
  channels?: string;
  imageUrl: string | null;
  name: string;
  onPress: () => void;
  testID: string;
};

/** Content rows draw a top hairline, including the first row. */
const createStyles = ({ styles: themeStyles }: ThemedStylesTheme) => ({
  row: {
    borderTopColor: themeStyles.border.borderColor,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

/** People-list row: contained portrait, name, the shows they appear on, and no subscribe control. */
export function PersonListRow({ channels, imageUrl, name, onPress, testID }: PersonListRowProps) {
  const styles = useThemedStyles(createStyles);
  const channelLine = channels !== undefined && channels.trim() !== '' ? channels : undefined;
  return (
    <View style={styles.row}>
      <ListRow
        leading={
          <CoverImage
            contentFit="contain"
            decodeEdge={LIST_ROW_ARTWORK_SIZE}
            frameBorder={false}
            opensViewer={false}
            style={artworkStyle}
            uri={imageUrl}
          />
        }
        onPress={onPress}
        subtitle={channelLine}
        subtitleNumberOfLines={1}
        testID={testID}
        title={name}
      />
    </View>
  );
}
