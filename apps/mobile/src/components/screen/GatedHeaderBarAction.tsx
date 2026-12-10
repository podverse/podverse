import { useCallback } from 'react';

import type { HeaderBarGate } from '../../membership/useFeatureGate';
import { useHeaderBarGate } from '../../membership/useFeatureGate';
import type { HeaderBarActionProps } from './HeaderBarAction';
import { HeaderBarAction } from './HeaderBarAction';

export type GatedHeaderBarActionProps = HeaderBarActionProps & {
  /** Account-only, or a membership feature. A denied press opens the shared dialog. */
  gate: HeaderBarGate;
};

/**
 * Title-bar action that stays visible when the person cannot use it. A denied press opens the
 * shared gate dialog and does not run `onPress`.
 */
export function GatedHeaderBarAction({ gate, onPress, ...rest }: GatedHeaderBarActionProps) {
  const blockIfDenied = useHeaderBarGate(gate);

  const handlePress = useCallback(() => {
    if (blockIfDenied()) {
      return;
    }
    onPress();
  }, [blockIfDenied, onPress]);

  return <HeaderBarAction {...rest} onPress={handlePress} />;
}
