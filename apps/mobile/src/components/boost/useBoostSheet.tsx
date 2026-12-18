import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';

import type { BoostSheetTarget } from './BoostSheet';
import { BoostSheet } from './BoostSheet';

type UseBoostSheet = {
  boostSheet: ReactNode;
  openBoost: (target: BoostSheetTarget) => void;
};

export function useBoostSheet(): UseBoostSheet {
  const [target, setTarget] = useState<BoostSheetTarget | null>(null);

  const openBoost = useCallback((next: BoostSheetTarget) => {
    setTarget(next);
  }, []);

  /**
   * Closes the sheet. Setup and the agreement open from More after the overlay is gone.
   * This handler does not navigate.
   */
  const leaveForSetup = useCallback(() => {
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
