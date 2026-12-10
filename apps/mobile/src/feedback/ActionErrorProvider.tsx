import type { PropsWithChildren } from 'react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { actionErrorDetailLine } from '@podverse/helpers';

import type { PlaybackErrorEvent } from '../../modules/podverse-media-engine';
import { ConfirmDialog } from '../components/feedback/ConfirmDialog';
import { navigateToErrorLogEntry } from '../navigation';
import { addByRssCredentialsStateForLastLoad } from '../playback/addByRssMediaAuth';
import {
  downloadErrorMessageKeys,
  playbackCredentialsMessageKeys,
  playbackErrorMessageKeys,
} from './actionErrorCopy';

type ActionErrorPresentation = {
  body: string;
  confirmLabel: string;
  logEntryId: number | null;
  showViewLog: boolean;
  title: string;
  visible: boolean;
};

export type ActionErrorContextValue = {
  openDownloadError: (reason: string | null, onConfirm: () => void) => void;
  openPlaybackError: (
    event: PlaybackErrorEvent | null,
    onConfirm: () => void,
    logEntryId: number | null
  ) => void;
};

const ActionErrorContext = createContext<ActionErrorContextValue | undefined>(undefined);

const hiddenPresentation = (): ActionErrorPresentation => ({
  body: '',
  confirmLabel: '',
  logEntryId: null,
  showViewLog: false,
  title: '',
  visible: false,
});

/**
 * One app-wide explanation for a failed play or download. Hosts call `openPlaybackError` or
 * `openDownloadError` from the control the user tapped. The dialog does not open on its own.
 */
export function ActionErrorProvider({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const [presentation, setPresentation] = useState<ActionErrorPresentation>(hiddenPresentation);
  const onConfirmRef = useRef<() => void>(() => {});

  const openWithKeys = useCallback(
    (
      keys: { bodyKey: string; confirmLabelKey: string; titleKey: string },
      detail: string,
      onConfirm: () => void,
      footnoteKey?: string,
      viewLog?: { logEntryId: number | null }
    ) => {
      onConfirmRef.current = onConfirm;
      const paragraphs = [t(keys.bodyKey)];
      if (detail.length > 0) {
        paragraphs.push(t('action_error.report', { detail }));
      }
      if (footnoteKey !== undefined) {
        paragraphs.push(t(footnoteKey));
      }
      const body = paragraphs.join('\n\n');
      setPresentation({
        body,
        confirmLabel: t(keys.confirmLabelKey),
        logEntryId: viewLog?.logEntryId ?? null,
        showViewLog: viewLog !== undefined,
        title: t(keys.titleKey),
        visible: true,
      });
    },
    [t]
  );

  const openPlaybackError = useCallback(
    (event: PlaybackErrorEvent | null, onConfirm: () => void, logEntryId: number | null) => {
      const kind = event?.kind ?? 'unknown';
      openWithKeys(
        playbackCredentialsMessageKeys(addByRssCredentialsStateForLastLoad(), event?.httpStatus) ??
          playbackErrorMessageKeys(kind),
        actionErrorDetailLine({
          code: event?.code ?? '',
          httpStatus: event?.httpStatus,
          message: event?.message ?? '',
          reason: kind,
        }),
        onConfirm,
        // Every playback failure is written to the error log, which keeps the media URL and ids
        // this dialog has no room for.
        'error_log.saved_footnote',
        { logEntryId }
      );
    },
    [openWithKeys]
  );

  const openDownloadError = useCallback(
    (reason: string | null, onConfirm: () => void) => {
      openWithKeys(
        downloadErrorMessageKeys(reason),
        actionErrorDetailLine({
          code: '',
          message: '',
          reason: reason ?? '',
        }),
        onConfirm
      );
    },
    [openWithKeys]
  );

  const close = useCallback(() => {
    setPresentation((current) => ({ ...current, visible: false }));
  }, []);

  const confirm = useCallback(() => {
    const action = onConfirmRef.current;
    setPresentation((current) => ({ ...current, visible: false }));
    action();
  }, []);

  const viewLog = useCallback(() => {
    const entryId = presentation.logEntryId;
    setPresentation((current) => ({ ...current, visible: false }));
    navigateToErrorLogEntry(entryId);
  }, [presentation.logEntryId]);

  const value = useMemo<ActionErrorContextValue>(
    () => ({ openDownloadError, openPlaybackError }),
    [openDownloadError, openPlaybackError]
  );

  return (
    <ActionErrorContext.Provider value={value}>
      {children}
      <ConfirmDialog
        body={presentation.body}
        cancelLabel={t('misc.cancel')}
        cancelTestID="action-error-cancel"
        confirmLabel={presentation.confirmLabel}
        confirmTestID="action-error-retry"
        onCancel={close}
        onConfirm={confirm}
        onSecondaryConfirm={presentation.showViewLog ? viewLog : undefined}
        secondaryConfirmLabel={presentation.showViewLog ? t('error_log.view_in_log') : undefined}
        secondaryConfirmTestID={presentation.showViewLog ? 'action-error-view-log' : undefined}
        testID="action-error-dialog"
        title={presentation.title}
        visible={presentation.visible}
      />
    </ActionErrorContext.Provider>
  );
}

export const useActionError = (): ActionErrorContextValue => {
  const context = useContext(ActionErrorContext);
  if (context === undefined) {
    throw new Error('useActionError must be used within ActionErrorProvider');
  }
  return context;
};
