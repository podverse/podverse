import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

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
  addByRssCapFromStored,
  initialSignInOfferSelection,
  nextSignInOfferBulkSelection,
  signInOfferRoom,
  toggleSignInOfferId,
} from '../../auth/signInOfferSelection';
import { saveSignedOutAddByRssFeedsToAccount } from '../../data/repositories/addByRssLoginSettle';
import { useSync } from '../../sync/SyncProvider';
import { SignInCapPicker, SignInOfferLoadState, SignInOfferScreenFrame } from './SignInCapPicker';

const TEST_ID_BASE = 'sign-in-add-by-rss-offer';

export function SignInAddByRssOfferScreen() {
  const { t } = useTranslation();
  const { accessToken, account, clearSession, refreshToken, setTokens } = useAuth();
  const { requestSync } = useSync();
  const { leave } = useSignInOfferLeaveGuard();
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

  const feedRows = draft.status === 'ready' ? draft.feedRows : [];
  const ids = useMemo(() => feedRows.map((row) => row.urlKey), [feedRows]);
  const room = signInOfferRoom(
    addByRssCapFromStored(account?.account_membership_status?.max_add_by_rss_feeds),
    account?.account_following_add_by_rss_channels?.length ?? 0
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
    () => feedRows.map((row) => ({ id: row.urlKey, label: row.title })),
    [feedRows]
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
        if (next.status === 'ready' && next.feedRows.length === 0) {
          await finishSignInOffer(requestSync, leave);
        }
      })
      .catch(() => {
        publishSignInOfferDraft({ status: 'error' });
      });
  }, [account, leave, requestSync]);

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
          if (currentAccount === null) {
            setConfirmError(true);
            return;
          }
          const urlByKey = new Map(ready.feedRows.map((row) => [row.urlKey, row.feedUrl]));
          const selectedUrls: string[] = [];
          for (const id of chosen) {
            const feedUrl = urlByKey.get(id);
            if (feedUrl !== undefined) {
              selectedUrls.push(feedUrl);
            }
          }
          if (selectedUrls.length > 0) {
            await saveSignedOutAddByRssFeedsToAccount(
              authRef.current,
              currentAccount,
              selectedUrls,
              'copy'
            );
          }
        }
        await finishSignInOffer(requestSync, leave);
      } catch {
        setConfirmError(true);
      } finally {
        addingRef.current = false;
        setAdding(false);
      }
    })();
  }, [account, draft, leave, requestSync, selected]);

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
      title={t('features.sign_in_offer.add_by_rss_title')}
    >
      {body}
    </SignInOfferScreenFrame>
  );
}
