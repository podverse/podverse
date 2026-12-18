'use client';

import { useTranslations } from 'next-intl';
import { useRef, useSyncExternalStore } from 'react';

import { Button, ChipRow, FormStack, LoadingSpinner, StatusBadge } from '@podverse/ui';
import type {
  BoostPaymentMethodChip,
  BoostPaymentMethodKey,
  BoostPaymentMethodState,
} from '@podverse/v4v-helpers';
import {
  BOOST_PAYMENT_STATE_CHECKING,
  BOOST_PAYMENT_STATE_NOT_SET_UP,
  boostPaymentMethodsForRail,
  boostRailLabelKey,
  buildBoostPaymentMethodRow,
  preferredBoostPaymentMethodKey,
} from '@podverse/v4v-helpers';

import {
  getServerBoostPaymentMethodPreferences,
  readBoostPaymentMethodPreferences,
  subscribeBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from '../../utils/value/boostPaymentMethodPreference';
import { weblnPaymentMethodAdapter } from '../../utils/value/webln';
import { showToast } from '../Toast/Toast';
import { DONATE_APP_BOOST_VALUE_KEY } from './boostPaymentScope';

export type BoostPaymentMethodRowModel = {
  chips: BoostPaymentMethodChip<BoostPaymentMethodKey>[];
  onSelect: (key: BoostPaymentMethodKey) => void;
  onUnavailable: () => void;
  railLabel: string;
  selected: BoostPaymentMethodChip<BoostPaymentMethodKey> | null;
};

export const useBoostPaymentMethodRow = (rail: string): BoostPaymentMethodRowModel => {
  const t = useTranslations();
  const weblnState = useSyncExternalStore(
    weblnPaymentMethodAdapter.subscribe,
    weblnPaymentMethodAdapter.getState,
    () => BOOST_PAYMENT_STATE_CHECKING
  );
  const prefs = useSyncExternalStore(
    subscribeBoostPaymentMethodPreferences,
    readBoostPaymentMethodPreferences,
    getServerBoostPaymentMethodPreferences
  );
  const preferenceWriteInFlightRef = useRef(false);

  const stateOf = (key: BoostPaymentMethodKey): BoostPaymentMethodState => {
    switch (key) {
      case 'webln':
        return weblnState;
      case 'nwc':
        return BOOST_PAYMENT_STATE_NOT_SET_UP;
      default: {
        const unexpected: never = key;
        return unexpected;
      }
    }
  };

  const row = buildBoostPaymentMethodRow({
    methods: boostPaymentMethodsForRail(rail, 'web'),
    preferredKey: preferredBoostPaymentMethodKey(prefs, rail),
    stateOf,
  });

  const labelKey = boostRailLabelKey(rail);
  const railLabel = labelKey === null ? '' : t(labelKey);

  const onSelect = (key: BoostPaymentMethodKey): void => {
    if (preferenceWriteInFlightRef.current) {
      return;
    }
    if (rail === '' || rail === DONATE_APP_BOOST_VALUE_KEY) {
      return;
    }
    preferenceWriteInFlightRef.current = true;
    try {
      const result = writePreferredBoostPaymentMethod(rail, key);
      if (!result.saved) {
        showToast(t('value.payment_methods.default_error'), 'error');
      }
    } finally {
      preferenceWriteInFlightRef.current = false;
    }
  };

  const onUnavailable = (): void => {
    showToast(t('value.payment_methods.rail_not_available'), 'warning');
  };

  return {
    chips: row.chips,
    onSelect,
    onUnavailable,
    railLabel,
    selected: row.selected,
  };
};

type BoostPaymentMethodRowProps = {
  model: BoostPaymentMethodRowModel;
  onSetup: () => void;
};

const statusText = (
  t: (key: string) => string,
  tone: BoostPaymentMethodChip<BoostPaymentMethodKey>['display']['tone']
): string | null => {
  switch (tone) {
    case 'pending':
      return t('value.payment_methods.status.checking');
    case 'connected':
      return t('value.payment_methods.status.connected');
    case 'reconnect':
      return t('value.payment_methods.status.reconnect');
    case 'not_connected':
      return t('value.payment_methods.status.not_connected');
    case 'unavailable':
      return null;
  }
};

export function BoostPaymentMethodRow({ model, onSetup }: BoostPaymentMethodRowProps) {
  const t = useTranslations();

  if (model.selected === null) {
    return (
      <span data-testid="boost-payment-method-unavailable">
        <Button onClick={model.onUnavailable} type="button" variant="secondary">
          {model.railLabel}
        </Button>
      </span>
    );
  }

  const chip = model.selected;
  const { action, tone } = chip.display;
  const text = statusText(t, tone);
  const setupLabel =
    action === 'reconnect'
      ? t('value.payment_methods.action.reconnect')
      : t('value.payment_methods.action.set_up');

  return (
    <>
      <ChipRow
        ariaLabel={t('value.payment_methods.methods_label')}
        items={model.chips.map((item) => ({
          key: item.key,
          label: t(item.labelKey),
        }))}
        onSelect={model.onSelect}
        selectedKey={chip.key}
        testId="boost-payment-methods"
      />
      <div
        aria-busy={tone === 'pending' ? true : undefined}
        aria-live="polite"
        data-testid="boost-payment-method-status"
      >
        <FormStack>
          {tone === 'pending' ? <LoadingSpinner decorative size="small" /> : null}
          {tone === 'connected' ? <StatusBadge variant="success">{text}</StatusBadge> : null}
          {tone === 'reconnect' ? <StatusBadge variant="warning">{text}</StatusBadge> : null}
          {tone === 'not_connected' ? <StatusBadge variant="neutral">{text}</StatusBadge> : null}
          {tone === 'pending' && text !== null ? <p>{text}</p> : null}
          {tone === 'connected' &&
          chip.state.status === 'connected' &&
          chip.state.balance !== null ? (
            <p data-testid="boost-payment-method-balance">
              {t('value.nwc.balance')}:{' '}
              {t('value.nwc.balance_sats', { count: chip.state.balance.amount })}
            </p>
          ) : null}
          {action === 'set_up' || action === 'reconnect' ? (
            <span data-testid="boost-payment-method-setup">
              <Button onClick={onSetup} type="button" variant="secondary">
                {setupLabel}
              </Button>
            </span>
          ) : null}
        </FormStack>
      </div>
    </>
  );
}
