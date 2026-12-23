import type { ReactNode } from 'react';
import { Children, createContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

export type SettingsDependentContextValue = {
  accessibilityHint: string;
  /** True while this row renders as a child of the parent switch. */
  nested: true;
};

/**
 * Set while child rows render inside {@link SettingsDependentGroup}. Absent on a standalone row.
 */
export const SettingsDependentContext = createContext<SettingsDependentContextValue | null>(null);

export type SettingsDependentGroupProps = {
  /** Parent control the children belong to. Render the same row used in a settings card. */
  parent: ReactNode;
  /** Already-localized name of the parent setting, read with each child switch. */
  parentLabel: string;
  children?: ReactNode;
  /**
   * Applied to the child block only, so the id mounts and unmounts with the children.
   */
  testID?: string;
};

/**
 * Parent setting plus the rows or sections that apply only while it is on. Callers place the
 * pair in one settings card; revealed content sits directly below the parent, full width, with
 * no nested card, indent, or extra gap. With no children, only the parent renders.
 */
export function SettingsDependentGroup({
  children,
  parent,
  parentLabel,
  testID,
}: SettingsDependentGroupProps) {
  const { t } = useTranslation();
  const childList = Children.toArray(children);
  const accessibilityHint = t('settings.dependent_of', { parent: parentLabel });
  const contextValue = useMemo(
    (): SettingsDependentContextValue => ({ accessibilityHint, nested: true }),
    [accessibilityHint]
  );

  return (
    <>
      {parent}
      {childList.length > 0 ? (
        <SettingsDependentContext.Provider value={contextValue}>
          <View testID={testID}>{childList}</View>
        </SettingsDependentContext.Provider>
      ) : null}
    </>
  );
}
