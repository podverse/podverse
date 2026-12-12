import { useCallback, useMemo, useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import type { DTOChannelDirectoryMatch } from '@podverse/helpers/dto';
import {
  canSubmitAddByRssFeed,
  resolveAddByRSSFeedUrlCredentials,
} from '@podverse/helpers-validation/client';

import { requestWithMobileAuthRefresh } from '../auth';
import { useAuth } from '../auth/AuthProvider';
import { addByRssCredentialStore, addByRssRepository } from '../data';
import { syncEventLogRepository } from '../data/repositories';
import { addByRssPromotion } from '../data/repositories/addByRssPromotion';
import {
  addByRssParseNoticeKey,
  buildAddByRssAddErrorLog,
  buildAddByRssParseFailureLog,
} from '../lib/addByRss/addByRssErrorLog';
import type { AddByRssCredentials } from '../lib/addByRss/credentials';
import {
  credentialNoticeKeyForParse,
  resolveAddByRssCredentialWriteOwner,
  splitAddByRssPastedUrl,
  toAddByRssCredentials,
} from '../lib/addByRss/credentials';
import { isValidAddByRssFeedUrl } from '../lib/addByRss/domain';
import { homeFeedRefresh } from '../lib/home/homeFeedRefresh';
import { useMembershipGate } from '../membership/MembershipGateProvider';
import { useAccessTier } from '../membership/useAccessTier';
import { ADD_BY_RSS_ADD_LOG_KIND } from '../sync/syncJobKinds';
import { useAddByRssParsePath } from './useAddByRssParsePath';

type UseAddByRssAddFlowOptions = {
  inputValue: string;
  onAfterAdd: () => Promise<void>;
  onDirectoryChannel?: (channel: DTOChannelDirectoryMatch) => void | Promise<void>;
  onNotice: (messageKey: string | null) => void;
  setInputValue: (value: string) => void;
};

/**
 * When the username/password toggle is on, both fields need at least one character. When it is
 * off, typed fields are ignored; a pasted `user:pass@` URL can still supply credentials at submit.
 */
const resolveTypedCredentials = (
  useBasicAuth: boolean,
  username: string,
  password: string
): { credentials: AddByRssCredentials | null; errorKey: string | null } => {
  if (!useBasicAuth) {
    return { credentials: null, errorKey: null };
  }
  const credentials = toAddByRssCredentials(username, password);
  return credentials === null
    ? { credentials: null, errorKey: 'features.add_by_rss.basic_auth_required_both' }
    : { credentials, errorKey: null };
};

export function useAddByRssAddFlow({
  inputValue,
  onAfterAdd,
  onDirectoryChannel,
  onNotice,
  setInputValue,
}: UseAddByRssAddFlowOptions) {
  const { accessToken, account, clearSession, refreshToken, setTokens } = useAuth();
  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const parsePath = useAddByRssParsePath();
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [addErrorKey, setAddErrorKey] = useState<string | null>(null);
  const [useBasicAuth, setUseBasicAuthState] = useState<boolean>(false);
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const isAddingRef = useRef(false);

  // Signed in, adding needs server-side parsing, so it is membership-tier, and feeds already
  // added stay visible and playable when a membership lapses. Signed out, the phone parses the
  // feed and nothing is gated.
  const addAccess = evaluateFeature('add_by_rss_add');

  const setUseBasicAuth = useCallback((next: boolean) => {
    setUseBasicAuthState(next);
    if (!next) {
      setUsername('');
      setPassword('');
    }
  }, []);

  /**
   * A pasted `https://user:pass@host/feed` moves its username and password into their own fields
   * and turns the Basic Auth toggle on. Only a change of more than one character counts as a paste,
   * so a URL typed by hand is never rewritten under the cursor; the add itself splits any userinfo
   * still in the field.
   */
  const handleFeedUrlChange = useCallback(
    (value: string) => {
      const isPaste = value.length - inputValue.length > 1;
      const split = isPaste ? splitAddByRssPastedUrl(value) : null;
      if (split === null || split.credentials === null) {
        setInputValue(value);
        return;
      }
      setInputValue(split.feedUrl);
      setUseBasicAuthState(true);
      setUsername(split.credentials.username);
      setPassword(split.credentials.password);
    },
    [inputValue, setInputValue]
  );

  const addFeed = useCallback(async () => {
    if (isAddingRef.current) {
      return;
    }

    if (parsePath === 'server' && isTierKnown && !addAccess.allowed) {
      openGate(addAccess.reason);
      return;
    }

    if (
      !canSubmitAddByRssFeed({
        feedUrl: inputValue,
        password,
        requireCredentials: useBasicAuth,
        username,
      })
    ) {
      return;
    }

    const typed = resolveTypedCredentials(useBasicAuth, username, password);
    if (typed.errorKey !== null) {
      setAddErrorKey(typed.errorKey);
      return;
    }

    const resolved = resolveAddByRSSFeedUrlCredentials(
      inputValue,
      typed.credentials?.username,
      typed.credentials?.password
    );
    if (resolved === null || !isValidAddByRssFeedUrl(resolved.feedUrl)) {
      setAddErrorKey('features.add_by_rss.invalid_url');
      return;
    }
    const feedUrl = resolved.feedUrl;
    const credentials = resolved.credentials;
    const authContext = { accessToken, clearSession, refreshToken, setTokens };

    // The keyboard covers the tab bar. Dismiss now so the list and tabs are reachable while parse runs.
    Keyboard.dismiss();
    isAddingRef.current = true;
    setIsAdding(true);
    setAddErrorKey(null);
    onNotice(null);
    try {
      // Signed in, the server follow is what the server parses and every device of the account
      // syncs. Signed out, the feed stays on this phone.
      if (parsePath === 'server') {
        // The follow only flags the feed; the username and password never leave in it.
        const followed = await requestWithMobileAuthRefresh(authContext, async (api) =>
          api.reqAccountFollowAddByRSSChannel({
            feed_url: feedUrl,
            image_url: null,
            ...(credentials !== null ? { requires_credentials: true } : {}),
            title: feedUrl,
          })
        );
        if (followed.directory_channel !== null) {
          const channel = followed.directory_channel;
          try {
            await addByRssPromotion.subscribeDirectoryChannel(channel.id_text);
          } catch (error) {
            console.warn('[add-by-rss] directory promotion failed', { error, feedCount: 1 });
          }
          try {
            await addByRssPromotion.recordPromotion(channel, 0);
          } catch (error) {
            console.warn('[add-by-rss] directory promotion log failed', { error, feedCount: 1 });
          }
          setInputValue('');
          setUsername('');
          setPassword('');
          setUseBasicAuthState(false);
          if (onDirectoryChannel !== undefined) {
            await onDirectoryChannel(channel);
          } else {
            await onAfterAdd();
          }
          return;
        }
      }

      // Saved before the parse so a rejected pair stays available to correct on the credentials
      // screen rather than having to be typed again.
      const credentialOwner = resolveAddByRssCredentialWriteOwner(
        parsePath,
        account?.id_text ?? null
      );
      if (credentials !== null && credentialOwner !== null) {
        await addByRssCredentialStore.set(credentialOwner, feedUrl, credentials);
      }

      // A URL with no credentials may already be a directory channel. A failed lookup still parses
      // on this device and does not surface an error.
      if (parsePath !== 'server' && credentials === null) {
        let promoted: DTOChannelDirectoryMatch | null = null;
        try {
          const matches = await addByRssPromotion.findMatches(authContext, [
            { feedUrl, items: [], podcastGuid: null },
          ]);
          const match = matches.get(feedUrl);
          if (match?.channel !== undefined && match.channel !== null) {
            const entry = await addByRssPromotion.subscribeDirectoryChannel(match.channel.id_text);
            if (entry !== null) {
              promoted = match.channel;
            }
          }
        } catch (error) {
          console.warn('[add-by-rss] directory match failed', { error, feedCount: 1 });
        }
        if (promoted !== null) {
          try {
            await addByRssPromotion.recordPromotion(promoted, 0);
          } catch (error) {
            console.warn('[add-by-rss] directory promotion log failed', { error, feedCount: 1 });
          }
          setInputValue('');
          setUsername('');
          setPassword('');
          setUseBasicAuthState(false);
          if (onDirectoryChannel !== undefined) {
            await onDirectoryChannel(promoted);
          } else {
            await onAfterAdd();
          }
          return;
        }
      }

      const { requestId, result } = await addByRssRepository.parseNowByPath(
        authContext,
        feedUrl,
        credentials,
        { followed: true, path: parsePath }
      );
      setInputValue('');
      setUsername('');
      setPassword('');
      setUseBasicAuthState(false);

      const failureLog = buildAddByRssParseFailureLog({
        feedUrl,
        jobKind: ADD_BY_RSS_ADD_LOG_KIND,
        occurredAt: Date.now(),
        requestId,
        result,
      });
      const credentialNoticeKey = credentialNoticeKeyForParse(result);
      const outcomeNotice = addByRssParseNoticeKey(result);
      if (failureLog === null && outcomeNotice === null) {
        onNotice('features.add_by_rss.status_parsed');
      } else {
        if (failureLog !== null) {
          void syncEventLogRepository.append(failureLog);
        }
        onNotice(
          credentialNoticeKey ?? outcomeNotice ?? 'error_log.add_by_rss.parse_failed_notice'
        );
      }
      await onAfterAdd();
      // Home stays mounted under the tab, so it will not reload on its own.
      homeFeedRefresh.notify();
    } catch (error) {
      if (handleGateError(error)) {
        return;
      }
      void syncEventLogRepository.append(buildAddByRssAddErrorLog(error, feedUrl, Date.now()));
      setAddErrorKey('error_log.add_by_rss.add_failed');
    } finally {
      isAddingRef.current = false;
      setIsAdding(false);
    }
  }, [
    accessToken,
    account?.id_text,
    addAccess,
    clearSession,
    handleGateError,
    inputValue,
    isTierKnown,
    onAfterAdd,
    onDirectoryChannel,
    onNotice,
    openGate,
    parsePath,
    password,
    refreshToken,
    setInputValue,
    setTokens,
    useBasicAuth,
    username,
  ]);

  const canSubmit = useMemo(
    () =>
      canSubmitAddByRssFeed({
        feedUrl: inputValue,
        password,
        requireCredentials: useBasicAuth,
        username,
      }),
    [inputValue, password, useBasicAuth, username]
  );

  return {
    addAccess,
    addErrorKey,
    addFeed,
    canSubmit,
    handleFeedUrlChange,
    isAdding,
    password,
    setPassword,
    setUseBasicAuth,
    setUsername,
    useBasicAuth,
    username,
  };
}
