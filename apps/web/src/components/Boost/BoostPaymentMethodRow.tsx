'use client';

import { useTranslations } from 'next-intl';
import { useRef, useSyncExternalStore } from 'react';

import { Button, ChipRow, FormStack, LoadingSpinner } from '@podverse/ui';
import type {
  BoostPaymentMethodChip,
  BoostPaymentMethodKey,
  BoostPaymentMethodState,
} from '@podverse/v4v-helpers';
import {
  BOOST_PAYMENT_STATE_CHECKING,
  BOOST_PAYMENT_STATE_NOT_SET_UP,
  BOOST_PAYMENT_STATE_UNAVAILABLE_HERE,
  boostPaymentMethodsForRail,
  boostRailLabelKey,
  buildBoostPaymentMethodRow,
  isBoostPaymentMethodRailSupported,
  isBoostRailSupported,
  preferredBoostPaymentMethodKey,
} from '@podverse/v4v-helpers';
import type { LocalBoostDeveloperMode } from '@podverse/v4v-metaboost';
import { localBoostDeveloperNoticeKey } from '@podverse/v4v-metaboost';

import { useConfig } from '../../contexts/Config';
import {
  getServerBoostPaymentMethodPreferences,
  readBoostPaymentMethodPreferences,
  subscribeBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from '../../utils/value/boostPaymentMethodPreference';
import { weblnPaymentMethodAdapter } from '../../utils/value/webln';
import { showToast } from '../Toast/Toast';
import { DONATE_APP_BOOST_VALUE_KEY } from './boostPaymentScope';

import styles from '../../styles/components/Boost/BoostForm.module.scss';

export type BoostPaymentMethodRowModel = {
  chips: BoostPaymentMethodChip<BoostPaymentMethodKey>[];
  onSelect: (key: BoostPaymentMethodKey) => void;
  onUnavailable: () => void;
  rail: string;
  railLabel: string;
  railSupported: boolean;
  selected: BoostPaymentMethodChip<BoostPaymentMethodKey> | null;
};

export const useBoostPaymentMethodRow = (rail: string): BoostPaymentMethodRowModel => {
  const t = useTranslations();
  const config = useConfig();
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
  const railSupported = isBoostRailSupported(rail, config.public.valueForValue.rails);

  const stateOf = (key: BoostPaymentMethodKey): BoostPaymentMethodState => {
    switch (key) {
      case 'webln':
        return isBoostPaymentMethodRailSupported(key, config.public.valueForValue.rails)
          ? weblnState
          : BOOST_PAYMENT_STATE_UNAVAILABLE_HERE;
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
    showToast(
      railSupported
        ? t('value.payment_methods.rail_not_available')
        : t('value.payment_methods.not_supported', { rail: railLabel }),
      'warning'
    );
  };

  return {
    chips: row.chips,
    onSelect,
    onUnavailable,
    rail,
    railLabel,
    railSupported,
    selected: row.selected,
  };
};

type BoostPaymentMethodRowProps = {
  hideMethodChips?: boolean;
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

const methodDescriptionKey = (key: BoostPaymentMethodKey): string =>
  `value.payment_methods.${key}.description`;

const developerNoticeText = (
  t: ReturnType<typeof useTranslations>,
  mode: LocalBoostDeveloperMode
): string | null => {
  const key = localBoostDeveloperNoticeKey(mode);
  switch (key) {
    case 'developer_skip_require_wallet':
      return t('value.payment_methods.developer_skip_require_wallet');
    case 'developer_skip_skip_wallet':
      return t('value.payment_methods.developer_skip_skip_wallet');
    case null:
      return null;
  }
};

export function BoostPaymentMethodRow({
  hideMethodChips = false,
  model,
  onSetup,
}: BoostPaymentMethodRowProps) {
  const t = useTranslations();
  const config = useConfig();
  const developerNotice = developerNoticeText(t, config.public.localBoostDeveloperMode);
  const skipPayment = developerNotice !== null;
  const notSupported =
    model.railLabel === ''
      ? null
      : t('value.payment_methods.not_supported', { rail: model.railLabel });

  if (model.selected === null) {
    return (
      <div className={styles.paymentMethodBlock}>
        {hideMethodChips ? null : (
          <span data-testid="boost-payment-method-unavailable">
            <Button onClick={model.onUnavailable} type="button" variant="secondary">
              {model.railLabel}
            </Button>
          </span>
        )}
        {skipPayment ? (
          <p className={styles.developerSkip} data-testid="boost-skip-payment">
            {developerNotice}
          </p>
        ) : null}
        {!model.railSupported && notSupported !== null ? (
          <p className={styles.paymentMethodCopy} data-testid="boost-payment-not-supported">
            {notSupported}
          </p>
        ) : (
          <p className={styles.paymentMethodCopy} data-testid="boost-payment-rail-unavailable">
            {t('value.payment_methods.rail_not_available')}
          </p>
        )}
        <hr className={styles.paymentMethodHairline} data-testid="boost-payment-method-hairline" />
      </div>
    );
  }

  const chip = model.selected;
  const { action, tone } = chip.display;
  const text = statusText(t, tone);
  const setupLabel =
    action === 'reconnect'
      ? t('value.payment_methods.action.reconnect')
      : t('value.payment_methods.action.set_up');
  const showSetup = model.railSupported && (action === 'set_up' || action === 'reconnect');

  return (
    <div className={styles.paymentMethodBlock}>
      {hideMethodChips ? null : (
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
      )}
      <div
        aria-busy={tone === 'pending' ? true : undefined}
        aria-live="polite"
        className={styles.paymentMethodStatus}
        data-testid="boost-payment-method-status"
      >
        <FormStack>
          {tone === 'pending' ? <LoadingSpinner decorative size="small" /> : null}
          {tone === 'connected' && text !== null ? (
            <p className={styles.paymentMethodConnected}>
              <span aria-hidden="true" className={styles.paymentMethodConnectedDot} />
              {text}
            </p>
          ) : null}
          {tone === 'reconnect' && text !== null ? <p>{text}</p> : null}
          {tone === 'not_connected' && text !== null ? <p>{text}</p> : null}
          {tone === 'pending' && text !== null ? <p>{text}</p> : null}
          {tone === 'connected' &&
          chip.state.status === 'connected' &&
          chip.state.balance !== null ? (
            <p data-testid="boost-payment-method-balance">
              {t('value.nwc.balance')}:{' '}
              {t('value.nwc.balance_sats', { count: chip.state.balance.amount })}
            </p>
          ) : null}
        </FormStack>
      </div>
      {skipPayment ? (
        <p className={styles.developerSkip} data-testid="boost-skip-payment">
          {developerNotice}
        </p>
      ) : null}
      {!model.railSupported && notSupported !== null ? (
        <p className={styles.paymentMethodCopy} data-testid="boost-payment-not-supported">
          {notSupported}
        </p>
      ) : null}
      {showSetup ? (
        <p className={styles.paymentMethodCopy} data-testid="boost-payment-setup-explanation">
          {t(methodDescriptionKey(chip.key))}
        </p>
      ) : null}
      {showSetup ? (
        <span data-testid="boost-payment-method-setup">
          <Button block onClick={onSetup} type="button" variant="secondary">
            {setupLabel}
          </Button>
        </span>
      ) : null}
      <hr className={styles.paymentMethodHairline} data-testid="boost-payment-method-hairline" />
    </div>
  );
}
