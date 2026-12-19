'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactElement, ReactNode } from 'react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { getValueForValueAgreementChoice } from '@podverse/helpers';
import {
  Button,
  CallToActionMessage,
  Card,
  FormErrorMessageText,
  FormMaxWidth,
  FormStack,
  LoadingSpinner,
  MainColumnStack,
  MainHeader,
  MainSidebarLayout,
  StatusBadge,
} from '@podverse/ui';
import {
  BOOST_PAYMENT_METHODS,
  BOOST_PAYMENT_STATE_CHECKING,
  BOOST_PAYMENT_STATE_UNAVAILABLE_HERE,
  type BoostPaymentMethodDescriptor,
  type BoostPaymentMethodDisplay,
  boostPaymentMethodDisplay,
  boostPaymentMethodsForRail,
  type BoostPaymentMethodState,
  boostRailLabelKey,
  boostsSupportedMethodsText,
  isBoostPaymentMethodRailSupported,
  preferredBoostPaymentMethodKey,
} from '@podverse/v4v-helpers';

import { InlineTextButton } from '../../components/InlineTextButton/InlineTextButton';
import { MainWrapper } from '../../components/Main/MainWrapper';
import { showToast } from '../../components/Toast/Toast';
import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { useModals } from '../../contexts/Modals';
import {
  getServerBoostPaymentMethodPreferences,
  readBoostPaymentMethodPreferences,
  subscribeBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from '../../utils/value/boostPaymentMethodPreference';
import { weblnPaymentMethodAdapter } from '../../utils/value/webln';

const webRailKeys = (): string[] => {
  const rails: string[] = [];
  for (const method of BOOST_PAYMENT_METHODS) {
    if (method.surfaces.includes('web') && !rails.includes(method.rail)) {
      rails.push(method.rail);
    }
  }
  return rails;
};

const weblnAlertKey = (
  state: BoostPaymentMethodState,
  unavailableNotice: boolean
): string | null => {
  if (state.status === 'needs_reconnect' && state.reason === 'permission_denied') {
    return 'value.payment_methods.webln.permission_denied';
  }
  if (state.status === 'error' && state.code === 'timed_out') {
    return 'value.payment_methods.webln.timed_out';
  }
  if (state.status === 'error' && state.code === 'unknown') {
    return 'value.payment_methods.webln.failed';
  }
  if (
    unavailableNotice &&
    state.status !== 'connected' &&
    state.status !== 'connecting' &&
    state.status !== 'needs_reconnect'
  ) {
    return 'value.payment_methods.webln.unavailable';
  }
  return null;
};

type MethodSectionProps = {
  method: BoostPaymentMethodDescriptor;
};

function MethodDefaultControl({
  methodKey,
  rail,
  setupAllowed,
}: {
  methodKey: string;
  rail: string;
  setupAllowed: boolean;
}) {
  const t = useTranslations();
  const writeInFlight = useRef(false);
  const prefs = useSyncExternalStore(
    subscribeBoostPaymentMethodPreferences,
    readBoostPaymentMethodPreferences,
    getServerBoostPaymentMethodPreferences
  );
  const preferredKey = preferredBoostPaymentMethodKey(prefs, rail);

  const onSetDefault = (): void => {
    if (writeInFlight.current) {
      return;
    }
    writeInFlight.current = true;
    try {
      const result = writePreferredBoostPaymentMethod(rail, methodKey);
      if (!result.saved) {
        showToast(t('value.payment_methods.default_error'), 'error');
      }
    } finally {
      writeInFlight.current = false;
    }
  };

  if (!setupAllowed) {
    return null;
  }

  if (preferredKey === methodKey) {
    return <p>{t('value.payment_methods.action.default')}</p>;
  }

  return (
    <Button onClick={onSetDefault} type="button" variant="secondary">
      {t('value.payment_methods.action.set_default')}
    </Button>
  );
}

function MethodFrame({
  busy = false,
  children,
  descriptionKey,
  method,
  setupAllowed,
}: MethodSectionProps & {
  busy?: boolean;
  children: ReactNode;
  descriptionKey: string;
  setupAllowed: boolean;
}) {
  const t = useTranslations();
  const labelId = `value-for-value-label-${method.key}`;
  return (
    <Card variant="bordered">
      <section
        aria-busy={busy ? true : undefined}
        aria-labelledby={labelId}
        data-testid={`value-for-value-method-${method.key}`}
        id={`value-for-value-method-${method.key}`}
      >
        <FormStack>
          <h3 id={labelId}>{t(method.labelKey)}</h3>
          <p data-testid={`value-for-value-description-${method.key}`}>{t(descriptionKey)}</p>
          {children}
          <MethodDefaultControl
            methodKey={method.key}
            rail={method.rail}
            setupAllowed={setupAllowed}
          />
        </FormStack>
      </section>
    </Card>
  );
}

function WeblnStatus({ tone }: { tone: BoostPaymentMethodDisplay['tone'] }): ReactElement {
  const t = useTranslations();
  switch (tone) {
    case 'pending':
      return (
        <>
          <LoadingSpinner decorative size="small" />
          <p>{t('value.payment_methods.status.checking')}</p>
        </>
      );
    case 'connected':
      return (
        <StatusBadge variant="success">{t('value.payment_methods.status.connected')}</StatusBadge>
      );
    case 'reconnect':
      return (
        <StatusBadge variant="warning">{t('value.payment_methods.status.reconnect')}</StatusBadge>
      );
    case 'not_connected':
      return (
        <StatusBadge variant="neutral">
          {t('value.payment_methods.status.not_connected')}
        </StatusBadge>
      );
    case 'unavailable':
      return <p>{t('value.payment_methods.status.unavailable')}</p>;
  }
}

function WeblnMethod({ method, setupAllowed }: MethodSectionProps & { setupAllowed: boolean }) {
  const t = useTranslations();
  const config = useConfig();
  const adapterState = useSyncExternalStore(
    weblnPaymentMethodAdapter.subscribe,
    weblnPaymentMethodAdapter.getState,
    () => BOOST_PAYMENT_STATE_CHECKING
  );
  const methodRailOn = isBoostPaymentMethodRailSupported(
    method.key,
    config.public.valueForValue.rails
  );
  const state = methodRailOn ? adapterState : BOOST_PAYMENT_STATE_UNAVAILABLE_HERE;
  const [unavailableNotice, setUnavailableNotice] = useState(false);
  const connectInFlight = useRef(false);
  const display = boostPaymentMethodDisplay(state);

  useEffect(() => {
    if (
      state.status === 'connected' ||
      state.status === 'connecting' ||
      state.status === 'needs_reconnect'
    ) {
      setUnavailableNotice(false);
    }
  }, [state.status]);

  const onConnect = (): void => {
    if (connectInFlight.current) {
      return;
    }
    connectInFlight.current = true;
    setUnavailableNotice(false);
    void (async () => {
      try {
        const result = await weblnPaymentMethodAdapter.connect();
        if (result.outcome === 'not_connected' && result.reason === 'unavailable') {
          setUnavailableNotice(true);
        }
      } finally {
        connectInFlight.current = false;
      }
    })();
  };

  const onDisconnect = (): void => {
    if (!window.confirm(t('value.payment_methods.webln.disconnect_confirm'))) {
      return;
    }
    void weblnPaymentMethodAdapter.disconnect();
  };

  const alertKey = weblnAlertKey(state, unavailableNotice);
  let action: ReactElement | null = null;
  if (display.tone === 'connected') {
    action = (
      <Button onClick={onDisconnect} type="button" variant="secondary">
        {t('value.payment_methods.action.disconnect')}
      </Button>
    );
  } else if (setupAllowed && display.action === 'set_up') {
    action = (
      <Button onClick={onConnect} type="button" variant="secondary">
        {t('value.payment_methods.action.set_up')}
      </Button>
    );
  } else if (setupAllowed && display.action === 'reconnect') {
    action = (
      <Button onClick={onConnect} type="button" variant="secondary">
        {t('value.payment_methods.action.reconnect')}
      </Button>
    );
  }

  if (!setupAllowed && display.tone !== 'connected') {
    return null;
  }

  return (
    <MethodFrame
      busy={display.tone === 'pending'}
      descriptionKey="value.payment_methods.webln.description"
      method={method}
      setupAllowed={setupAllowed}
    >
      <div aria-live="polite">
        <FormStack>
          <WeblnStatus tone={display.tone} />
        </FormStack>
      </div>
      {alertKey !== null ? (
        <div data-testid="value-for-value-webln-error">
          <FormErrorMessageText message={t(alertKey)} />
        </div>
      ) : null}
      {state.status === 'connected' ? (
        <div data-testid="value-for-value-webln-identity">
          <FormStack>
            {state.displayName !== null && state.displayName !== '' ? (
              <>
                <p>{t('value.nwc.wallet')}</p>
                <p data-testid="value-for-value-webln-wallet">{state.displayName}</p>
              </>
            ) : null}
            <p>{t('value.nwc.balance')}</p>
            <p data-testid="value-for-value-webln-balance">
              {state.balance !== null
                ? t('value.nwc.balance_sats', { count: state.balance.amount })
                : t('value.nwc.balance_unavailable')}
            </p>
            {state.address !== null && state.address !== '' ? (
              <>
                <p>{t('value.nwc.lightning_address')}</p>
                <p data-testid="value-for-value-webln-address">{state.address}</p>
              </>
            ) : null}
            {state.publicKey !== null && state.publicKey !== '' ? (
              <>
                <p>{t('value.nwc.public_key')}</p>
                <p data-testid="value-for-value-webln-public-key">{state.publicKey}</p>
              </>
            ) : null}
          </FormStack>
        </div>
      ) : null}
      {action}
    </MethodFrame>
  );
}

function RailMethod(props: MethodSectionProps & { setupAllowed: boolean }): ReactElement | null {
  switch (props.method.key) {
    case 'webln':
      return <WeblnMethod {...props} />;
    case 'nwc':
      return null;
  }
}

function RailBlock({ rail, setupAllowed }: { rail: string; setupAllowed: boolean }) {
  const t = useTranslations();
  const labelKey = boostRailLabelKey(rail);
  return (
    <section id={`value-for-value-rail-${rail}`}>
      <FormStack>
        {labelKey !== null ? <h2>{t(labelKey)}</h2> : null}
        {boostPaymentMethodsForRail(rail, 'web').map((method) => (
          <RailMethod key={method.key} method={method} setupAllowed={setupAllowed} />
        ))}
      </FormStack>
    </section>
  );
}

export function BoostsPageClient() {
  const t = useTranslations();
  const router = useRouter();
  const { loggedInAccount } = useAccount();
  const { setModalAuthLogin } = useModals();
  const config = useConfig();
  const weblnState = useSyncExternalStore(
    weblnPaymentMethodAdapter.subscribe,
    weblnPaymentMethodAdapter.getState,
    () => BOOST_PAYMENT_STATE_CHECKING
  );

  const version = config.public.legal.valueForValueAgreement.version;
  const choice =
    loggedInAccount !== null && version !== ''
      ? getValueForValueAgreementChoice(loggedInAccount.account_settings, version)
      : null;
  const setupAllowed = choice === 'allowed';
  const showRemoveOnly = choice === 'stale_acceptance' && weblnState.status === 'connected';
  const supportedMethods = boostsSupportedMethodsText('web', (key) => t(key));

  const openAgreement = (): void => {
    router.push(ROUTES.BOOSTS_AGREEMENT);
  };

  return (
    <>
      <MainHeader title={t('media_player.boosts')} />
      <MainWrapper>
        <MainSidebarLayout>
          <MainColumnStack>
            <FormMaxWidth>
              <FormStack>
                {loggedInAccount === null ? (
                  <CallToActionMessage
                    buttonLabel={t('authentication.login')}
                    message={t('authentication.login_required')}
                    onButtonClick={() => {
                      setModalAuthLogin({ isOpen: true });
                    }}
                  />
                ) : null}
                {loggedInAccount !== null && choice === 'allowed' ? (
                  <p>
                    {t('value.payment_methods.agreement.accepted')}{' '}
                    <InlineTextButton
                      onClick={openAgreement}
                      testId="boosts-agreement-link"
                      type="button"
                    >
                      {t('boosts_agreement.open')}
                    </InlineTextButton>
                  </p>
                ) : null}
                {loggedInAccount !== null && choice !== null && choice !== 'allowed' ? (
                  <div data-testid="value-for-value-agreement">
                    <FormStack>
                      <p data-testid="value-for-value-intro">{t('boosts_agreement.intro')}</p>
                      <p data-testid="value-for-value-supported">
                        {t('boosts_agreement.supported', { methods: supportedMethods })}
                      </p>
                      <p>{t('boosts_agreement.stopped')}</p>
                      <Button onClick={openAgreement} type="button">
                        {t('boosts_agreement.open')}
                      </Button>
                    </FormStack>
                  </div>
                ) : null}
                {setupAllowed || showRemoveOnly
                  ? webRailKeys().map((rail) => (
                      <RailBlock key={rail} rail={rail} setupAllowed={setupAllowed} />
                    ))
                  : null}
              </FormStack>
            </FormMaxWidth>
          </MainColumnStack>
        </MainSidebarLayout>
      </MainWrapper>
    </>
  );
}
