import type { ReactElement } from 'react';
import { memo, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { signInOfferRemaining } from '../../auth/signInOfferSelection';
import { Button } from '../../components/primitives/Button';
import { CheckboxRow } from '../../components/primitives/CheckboxMark';
import { FillList } from '../../components/primitives/FillList';
import { HeaderBarChrome } from '../../components/screen/HeaderBarChrome';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

export type SignInCapPickerRow = {
  id: string;
  label: string;
};

type OfferRowProps = {
  checked: boolean;
  disabled: boolean;
  id: string;
  label: string;
  onToggle: (id: string) => void;
  testID: string;
};

const OfferRow = memo(function OfferRow({
  checked,
  disabled,
  id,
  label,
  onToggle,
  testID,
}: OfferRowProps) {
  const styles = useThemedStyles(createStyles);
  const onPress = useCallback(() => {
    onToggle(id);
  }, [id, onToggle]);

  return (
    <CheckboxRow
      checked={checked}
      disabled={disabled}
      label={label}
      onPress={onPress}
      style={styles.row}
      testID={testID}
    />
  );
});

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    counter: {
      ...typography.body,
      color: themeStyles.textSecondary.color,
    },
    error: {
      ...typography.body,
      color: themeStyles.textSecondary.color,
    },
    fill: {
      flex: 1,
    },
    footer: {
      gap: tokens.spacing.md,
      paddingHorizontal: tokens.spacing.lg,
      paddingTop: tokens.spacing.lg,
    },
    header: {
      gap: tokens.spacing.md,
      paddingBottom: tokens.spacing.md,
      paddingHorizontal: tokens.spacing.lg,
      paddingTop: tokens.spacing.lg,
    },
    root: {
      backgroundColor: themeStyles.screen.backgroundColor,
      flex: 1,
    },
    row: {
      paddingHorizontal: tokens.spacing.lg,
      paddingVertical: tokens.spacing.md,
    },
  });

function offerRowKey(row: SignInCapPickerRow): string {
  return row.id;
}

type SignInCapPickerProps = {
  adding: boolean;
  confirmError: boolean;
  onAdd: () => void;
  onBulk: () => void;
  onToggle: (id: string) => void;
  room: number | null;
  rows: SignInCapPickerRow[];
  selected: readonly string[];
  testIDBase: string;
};

export function SignInCapPicker({
  adding,
  confirmError,
  onAdd,
  onBulk,
  onToggle,
  room,
  rows,
  selected,
  testIDBase,
}: SignInCapPickerProps): ReactElement {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const remaining = signInOfferRemaining(room, selected.length);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const selectionLabel =
    selected.length > 0 ? t('features.sign_in_offer.clear') : t('features.sign_in_offer.select');

  const listHeader = (
    <View style={styles.header}>
      <Button
        fullWidth
        label={selectionLabel}
        onPress={onBulk}
        testID={`${testIDBase}-clear`}
        variant="secondary"
      />
      {remaining === null ? null : (
        <Text style={styles.counter} testID={`${testIDBase}-remaining`}>
          {t('features.sign_in_offer.remaining', { count: remaining })}
        </Text>
      )}
    </View>
  );

  const listFooter = (
    <View style={styles.footer}>
      {confirmError ? (
        <Text accessibilityLiveRegion="polite" style={styles.error} testID={`${testIDBase}-error`}>
          {t('features.sign_in_offer.load_error')}
        </Text>
      ) : null}
      <Button
        fullWidth
        label={t('features.sign_in_offer.add')}
        loading={adding}
        onPress={onAdd}
        size="form"
        testID={`${testIDBase}-add`}
      />
    </View>
  );

  const renderItem = useCallback(
    ({ item }: { item: SignInCapPickerRow }) => {
      const checked = selectedSet.has(item.id);
      return (
        <OfferRow
          checked={checked}
          disabled={!checked && remaining === 0}
          id={item.id}
          label={item.label}
          onToggle={onToggle}
          testID={`${testIDBase}-row-${item.id}`}
        />
      );
    },
    [onToggle, remaining, selectedSet, testIDBase]
  );

  return (
    <FillList
      data={rows}
      extraData={selected}
      keyExtractor={offerRowKey}
      ListFooterComponent={listFooter}
      ListHeaderComponent={listHeader}
      renderItem={renderItem}
      style={styles.fill}
    />
  );
}

type SignInOfferScreenFrameProps = {
  children: ReactElement;
  testID: string;
  title: string;
};

export function SignInOfferScreenFrame({
  children,
  testID,
  title,
}: SignInOfferScreenFrameProps): ReactElement {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.root} testID={testID}>
      <HeaderBarChrome title={title} />
      {children}
    </View>
  );
}

type SignInOfferLoadStateProps = {
  error: boolean;
  onRetry: () => void;
  testIDBase: string;
};

export function SignInOfferLoadState({
  error,
  onRetry,
  testIDBase,
}: SignInOfferLoadStateProps): ReactElement {
  const styles = useThemedStyles(createStyles);
  if (error) {
    return (
      <View style={styles.fill}>
        <RetryableError
          errorKey="features.sign_in_offer.load_error"
          onRetry={onRetry}
          testID={`${testIDBase}-error`}
        />
      </View>
    );
  }
  return <LoadingSection />;
}
