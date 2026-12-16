import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { DTOAccount } from '@podverse/helpers/dto';
import { resolveOpmlImportError } from '@podverse/helpers/opml';
import type { OpmlImportStatusResponse } from '@podverse/helpers-requests';

import { requestWithMobileAuthRefresh } from '../auth';
import { useAuth } from '../auth/AuthProvider';
import { isMobileE2eFromEnv } from '../config/env';
import type { MobileAuthRequestContext } from '../data';
import { accountRepository, addByRssRepository } from '../data';
import { bindTranslate } from '../i18n/bindTranslate';
import {
  applyOpmlDeviceAdds,
  selectOpmlFeedsForDeviceParse,
} from '../lib/addByRss/opmlDeviceFeeds';
import { resolveAddByRssParsePath } from '../lib/addByRss/parsePath';
import { buildE2eSampleOpml } from '../lib/opml/e2eSampleOpml';
import { pollOpmlImportStatus } from '../lib/opml/pollOpmlImportStatus';
import {
  buildOpmlRateLimitMessage,
  handleRateLimitMessage,
} from '../lib/rateLimit/handleRateLimitMessage';
import { useSync } from '../sync';

const pickOpmlText = async (): Promise<string | null> => {
  if (isMobileE2eFromEnv()) {
    return buildE2eSampleOpml();
  }

  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
    type: ['application/xml', 'text/xml', 'text/x-opml', '*/*'],
  });

  if (result.canceled) {
    return null;
  }

  const asset = result.assets[0];
  if (asset === undefined) {
    return null;
  }

  return FileSystem.readAsStringAsync(asset.uri);
};

const readLoadedAccount = async (): Promise<DTOAccount | null> => {
  try {
    return await accountRepository.getSnapshot();
  } catch {
    // A snapshot this import cannot read is not loaded, so the server report stays.
    return null;
  }
};

/**
 * Failed feeds this account cannot save on the server are parsed on the phone, one at a time.
 * A feed that does not land as this account's follow keeps the server's failed row. The import
 * the server already finished still succeeds.
 */
const reportWithPhoneParsedFeeds = async (
  finalReport: OpmlImportStatusResponse,
  context: MobileAuthRequestContext
): Promise<OpmlImportStatusResponse> => {
  const account = await readLoadedAccount();
  const phoneParse =
    account !== null && resolveAddByRssParsePath(account, { isAuthenticated: true }) === 'device';
  const feedUrls = selectOpmlFeedsForDeviceParse(finalReport, phoneParse);
  if (account === null || !phoneParse) {
    return applyOpmlDeviceAdds(finalReport, []);
  }

  const stored: string[] = [];
  for (const feedUrl of feedUrls) {
    try {
      const parsed = await addByRssRepository.parseNowOnDevice(context, feedUrl, null, {
        followed: true,
      });
      if ('blocked' in parsed) {
        continue;
      }
      if (parsed.result.status === 'failed') {
        continue;
      }
      const row = await addByRssRepository.getFeedByUrl(feedUrl);
      if (row !== null && row.followed !== false && row.ownerAccountIdText === account.id_text) {
        stored.push(feedUrl);
      }
    } catch {
      // This feed stays the server's failed row. The next feed still parses.
    }
  }

  return applyOpmlDeviceAdds(finalReport, stored);
};

export function useOpmlImport() {
  const { t } = useTranslation();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { requestSync } = useSync();
  const [isImporting, setIsImporting] = useState(false);
  const [importReport, setImportReport] = useState<OpmlImportStatusResponse | null>(null);
  const [importErrorKey, setImportErrorKey] = useState<string | null>(null);
  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);
  const [importNoticeKey, setImportNoticeKey] = useState<string | null>(null);
  const [rateLimitMessage, setRateLimitMessage] = useState<string | null>(null);

  const closeRateLimitModal = useCallback(() => {
    setRateLimitMessage(null);
  }, []);

  const startImport = useCallback(async () => {
    if (status !== 'authenticated') {
      setImportErrorKey('authentication.login_required');
      setImportNoticeKey(null);
      return;
    }

    setIsImporting(true);
    setImportReport(null);
    setImportErrorKey(null);
    setImportErrorMessage(null);
    setImportNoticeKey('settings.opml.import_loading');
    setRateLimitMessage(null);

    try {
      const opml = await pickOpmlText();
      if (opml === null) {
        setImportNoticeKey(null);
        return;
      }

      const authContext = {
        accessToken,
        clearSession,
        refreshToken,
        setTokens,
      };

      const { request_id: requestId } = await requestWithMobileAuthRefresh(
        authContext,
        async (api) => api.reqAccountOpmlImport({ opml })
      );

      const finalReport = await pollOpmlImportStatus({
        requestId,
        fetchStatus: async (id) =>
          requestWithMobileAuthRefresh(authContext, async (api) =>
            api.reqAccountOpmlImportStatus(id)
          ),
        onStatusUpdate: (statusResponse) => {
          setImportReport(statusResponse);
        },
      });

      if (finalReport.status === 'failed') {
        setImportErrorKey('settings.opml.import_error');
        setImportErrorMessage(null);
        setImportNoticeKey(null);
      } else {
        const displayed = await reportWithPhoneParsedFeeds(finalReport, authContext);
        setImportReport(displayed);
        setImportNoticeKey('settings.opml.import_success');
        setImportErrorKey(null);
        setImportErrorMessage(null);
      }

      if (finalReport.rateLimited !== undefined) {
        setRateLimitMessage(
          buildOpmlRateLimitMessage(
            finalReport.rateLimited.limit,
            finalReport.rateLimited.retryAfterSeconds,
            bindTranslate(t)
          )
        );
      }

      // Directory follows from the import are reconciled through the queue, which reports to the
      // sync indicator. Feeds stored only on this phone are already local and are not uploaded.
      // The queue does not extend this spinner.
      requestSync('pull-to-refresh');
    } catch (error) {
      const rateLimitText = handleRateLimitMessage(error, bindTranslate(t));
      if (rateLimitText !== null) {
        setRateLimitMessage(rateLimitText);
        setImportNoticeKey(null);
        setImportErrorKey(null);
        setImportErrorMessage(null);
      } else {
        const resolved = resolveOpmlImportError(error);
        if (resolved !== null) {
          setImportErrorMessage(bindTranslate(t)(`settings.${resolved.i18nKey}`, resolved.values));
          setImportErrorKey(null);
        } else {
          setImportErrorKey('settings.opml.import_error');
          setImportErrorMessage(null);
        }
        setImportNoticeKey(null);
      }
    } finally {
      setIsImporting(false);
    }
  }, [accessToken, clearSession, refreshToken, requestSync, setTokens, status, t]);

  return {
    closeRateLimitModal,
    importErrorKey,
    importErrorMessage,
    importNoticeKey,
    importReport,
    isImporting,
    rateLimitMessage,
    startImport,
  };
}
