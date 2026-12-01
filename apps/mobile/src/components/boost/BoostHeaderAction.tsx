import { FontAwesome6 } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { LIST_ROW_ACTION_ICON_SIZE } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { HeaderBarAction } from '../screen/HeaderBarAction';

type BoostHeaderActionProps = {
  onPress: () => void;
  testID: string;
};

/** Highlight-yellow speech-bubble boost control for a stack title bar or the full player action row. */
export function BoostHeaderAction({ onPress, testID }: BoostHeaderActionProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();

  return (
    <HeaderBarAction
      accessibilityLabel={t('value.boost')}
      iconElement={
        <FontAwesome6
          color={tokens.button.highlightBg}
          name="comment-dollar"
          size={LIST_ROW_ACTION_ICON_SIZE}
          solid
        />
      }
      onPress={onPress}
      testID={testID}
    />
  );
}
