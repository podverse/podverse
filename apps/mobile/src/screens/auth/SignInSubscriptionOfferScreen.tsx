import type { ParamListBase } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import {
  deriveMembershipState,
  evaluateFeatureAccess,
  MAX_BULK_FOLLOW_CHANNELS,
} from '@podverse/helpers';

import { useAuth } from '../../auth/AuthProvider';
import {
  finishSignInOffer,
  loadSignInOfferDraft,
  publishSignInOfferDraft,
  readSignInOfferDraft,
  readSignInOfferDraftGeneration,
  subscribeSignInOfferDraft,
  useSignInOfferLeaveGuard,
} from '../../auth/SignInLibraryOfferHost';
import {
  followCapFromStored,
  initialSignInOfferSelection,
  nextSignInOfferBulkSelection,
  signInOfferRoom,
  toggleSignInOfferId,
} from '../../auth/signInOfferSelection';
import { subscriptionsRepository } from '../../data/repositories/subscriptionsRepository';
import { publishFollowLimit } from '../../membership/followLimitNotice';
import { ROOT_STACK_ROUTES } from '../../navigation';
import { useSync } from '../../sync/SyncProvider';
import { SignInCapPicker, SignInOfferLoadState, SignInOfferScreenFrame } from './SignInCapPicker';

const TEST_ID_BASE = 'sign-in-subscription-offer';

export function SignInSubscriptionOfferScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const { accessToken, account, clearSession, refreshToken, setTokens } = useAuth();
  const { requestSync } = useSync();
  const { leave, permitLeave } = useSignInOfferLeaveGuard();
  const draft = useSyncExternalStore(subscribeSignInOfferDraft, readSignInOfferDraft);
  const generation = useSyncExternalStore(
    subscribeSignInOfferDraft,
    readSignInOfferDraftGeneration
  );
  const authRef = useRef({ accessToken, clearSession, refreshToken, setTokens });
  authRef.current = { accessToken, clearSession, refreshToken, setTokens };
  const addingRef = useRef(false);
  const [adding, setAdding] = useState(false);
  const [confirmError, setConfirmError] = useState(false);

  const directoryRows = draft.status === 'ready' ? draft.directoryRows : [];
  const ids = useMemo(() => directoryRows.map((row) => row.idText), [directoryRows]);
  const room = signInOfferRoom(
    followCapFromStored(account?.account_membership_status?.max_follows),
    draft.status === 'ready' ? draft.alreadyFollowed : 0
  );
  const roomKey = room === null ? 'unlimited' : String(room);
  const signature = `${generation}:${roomKey}:${ids.join('\u0000')}`;
  const [appliedSignature, setAppliedSignature] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  if (draft.status === 'ready' && appliedSignature !== signature) {
    setAppliedSignature(signature);
    setSelected(initialSignInOfferSelection(ids, room));
  }

  const rows = useMemo(
    () => directoryRows.map((row) => ({ id: row.idText, label: row.title })),
    [directoryRows]
  );

  const onRetry = useCallback(() => {
    if (account === null) {
      return;
    }
    const context = authRef.current;
    publishSignInOfferDraft({ status: 'loading' });
    void loadSignInOfferDraft(account, context)
      .then(async (next) => {
        publishSignInOfferDraft(next);
        if (next.status !== 'ready' || next.directoryRows.length > 0) {
          return;
        }
        if (next.addByRssAllowed && next.feedRows.length > 0) {
          permitLeave();
          navigation.replace(ROOT_STACK_ROUTES.SignInAddByRssOffer);
          return;
        }
        await finishSignInOffer(requestSync, leave);
      })
      .catch(() => {
        publishSignInOfferDraft({ status: 'error' });
      });
  }, [account, leave, navigation, permitLeave, requestSync]);

  const onBulk = useCallback(() => {
    setSelected((current) =>
      nextSignInOfferBulkSelection({ idsInOrder: ids, room, selected: current })
    );
  }, [ids, room]);

  const onToggle = useCallback(
    (id: string) => {
      setSelected((current) =>
        toggleSignInOfferId({ id, idsInOrder: ids, room, selected: current })
      );
    },
    [ids, room]
  );

  const onAdd = useCallback(() => {
    if (addingRef.current || draft.status !== 'ready') {
      return;
    }
    addingRef.current = true;
    setAdding(true);
    setConfirmError(false);
    const chosen = selected;
    const ready = draft;
    const currentAccount = account;
    void (async () => {
      try {
        if (chosen.length > 0) {
          for (let index = 0; index < chosen.length; index += MAX_BULK_FOLLOW_CHANNELS) {
            const chunk = chosen.slice(index, index + MAX_BULK_FOLLOW_CHANNELS);
            const response = await subscriptionsRepository.followDirectoryChannelsBulk(
              authRef.current,
              chunk
            );
            if (response.follow_limit !== undefined) {
              publishFollowLimit(response.follow_limit.limit);
              break;
            }
          }
        }
        const addByRssAllowed =
          currentAccount !== null &&
          evaluateFeatureAccess('add_by_rss_add', deriveMembershipState(currentAccount)).allowed;
        if (addByRssAllowed && ready.feedRows.length > 0) {
          permitLeave();
          navigation.replace(ROOT_STACK_ROUTES.SignInAddByRssOffer);
          return;
        }
        await finishSignInOffer(requestSync, leave);
      } catch {
        setConfirmError(true);
      } finally {
        addingRef.current = false;
        setAdding(false);
      }
    })();
  }, [account, draft, leave, navigation, permitLeave, requestSync, selected]);

  const body =
    draft.status === 'ready' ? (
      <SignInCapPicker
        adding={adding}
        confirmError={confirmError}
        onAdd={onAdd}
        onBulk={onBulk}
        onToggle={onToggle}
        room={room}
        rows={rows}
        selected={selected}
        testIDBase={TEST_ID_BASE}
      />
    ) : (
      <SignInOfferLoadState
        error={draft.status === 'error'}
        onRetry={onRetry}
        testIDBase={TEST_ID_BASE}
      />
    );

  return (
    <SignInOfferScreenFrame
      testID={`${TEST_ID_BASE}-screen`}
      title={t('features.sign_in_offer.subscriptions_title')}
    >
      {body}
    </SignInOfferScreenFrame>
  );
}
