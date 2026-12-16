'use client';

import { useTranslations } from 'next-intl';

import type { DTOAccount } from '@podverse/helpers';
import { SwitchButton } from '@podverse/ui';

import { useAccount } from '../../contexts/Account';
import { useModals } from '../../contexts/Modals';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useLoadingMap } from '../../hooks/useLoadingMap';
import { useMembershipGate } from '../../hooks/useMembershipGate';

type PersonNotificationSettingsProps = {
  personIdText: string;
};

export function PersonNotificationSettings({ personIdText }: PersonNotificationSettingsProps) {
  const tMisc = useTranslations('misc');
  const tSettings = useTranslations('settings');
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const { setModalAuthLogin } = useModals();
  const { blockUnlessFeature, tryHandleMembershipGateError } = useMembershipGate();
  const { loadingMap, withLoading } = useLoadingMap();
  const row = loggedInAccount?.account_notification_persons?.find(
    (person) => person.person_id_text === personIdText
  );
  const allow = row !== undefined;
  const theirShows = row?.notify_for_hosted_shows !== false;

  const applyAccount = (updated: DTOAccount) => {
    setLoggedInAccount(updated);
  };

  const setAllow = (next: boolean) => {
    if (loggedInAccount === null || loggedInAccount === undefined) {
      setModalAuthLogin({ isOpen: true });
      return;
    }
    if (next && blockUnlessFeature('notifications')) {
      return;
    }
    void withLoading('person-notification-allow', async () => {
      try {
        const api = getApiRequestService();
        const updated = next
          ? await api.reqAccountNotificationPersonEnable({ person_id_text: personIdText })
          : await api.reqAccountNotificationPersonDisable({ person_id_text: personIdText });
        applyAccount(updated);
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          console.warn('Could not update person notifications', error);
        }
      }
    });
  };

  const setTheirShows = (next: boolean) => {
    if (loggedInAccount === null || loggedInAccount === undefined) {
      setModalAuthLogin({ isOpen: true });
      return;
    }
    if (blockUnlessFeature('notifications')) {
      return;
    }
    void withLoading('person-notification-hosted', async () => {
      try {
        const updated = await getApiRequestService().reqAccountNotificationPersonHostedShows({
          notify_for_hosted_shows: next,
          person_id_text: personIdText,
        });
        applyAccount(updated);
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          console.warn('Could not update Their Shows', error);
        }
      }
    });
  };

  return (
    <div>
      <SwitchButton
        aria-describedby="person-notification-allow-help"
        checked={allow}
        id="person-notification-allow"
        label={tSettings('notifications.allow')}
        loading={loadingMap['person-notification-allow'] === true}
        onChange={(next) => {
          setAllow(next);
        }}
        stateOffLabel={tMisc('off')}
        stateOnLabel={tMisc('on')}
      />
      {allow ? (
        <>
          <SwitchButton
            aria-describedby="person-notification-hosted-help"
            checked={theirShows}
            id="person-notification-hosted"
            label={tSettings('notifications.their_shows')}
            loading={loadingMap['person-notification-hosted'] === true}
            onChange={(next) => {
              setTheirShows(next);
            }}
            stateOffLabel={tMisc('off')}
            stateOnLabel={tMisc('on')}
          />
          <p id="person-notification-hosted-help">{tSettings('notifications.their_shows_help')}</p>
        </>
      ) : null}
    </div>
  );
}
