import type { ReactNode } from 'react';
import { useCallback, useRef, useState } from 'react';

import { setBoostSetupReturn } from '../../v4v/boostSetupReturn';
import type { BoostSheetTarget } from './BoostSheet';
import { BoostSheet } from './BoostSheet';

type UseBoostSheet = {
  boostSheet: ReactNode;
  openBoost: (target: BoostSheetTarget) => void;
};

export function useBoostSheet(): UseBoostSheet {
  const [target, setTarget] = useState<BoostSheetTarget | null>(null);
  const targetRef = useRef(target);
  targetRef.current = target;

  const openBoost = useCallback((next: BoostSheetTarget) => {
    setTarget(next);
  }, []);

  /**
   * Closes the sheet and stores the handler that opens this same target again.
   * Value for Value calls that handler. This handler does not navigate.
   */
  const leaveForSetup = useCallback(() => {
    const openTarget = targetRef.current;
    setBoostSetupReturn(() => {
      setTarget(openTarget);
    });
    setTarget(null);
  }, []);

  return {
    boostSheet: (
      <BoostSheet
        leaveForSetup={leaveForSetup}
        onClose={() => {
          setTarget(null);
        }}
        target={target}
      />
    ),
    openBoost,
  };
}
