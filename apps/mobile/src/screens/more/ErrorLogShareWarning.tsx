import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { CheckboxRow } from '../../components/primitives';
import {
  hideErrorLogShareWarning,
  isErrorLogShareWarningHidden,
} from '../../prefs/errorLogShareWarning';

export type ErrorLogShareAction = 'copy' | 'email' | 'share';

const CONFIRM_LABEL_KEYS: Record<ErrorLogShareAction, string> = {
  copy: 'error_log.share_warning.confirm_copy',
  email: 'error_log.share_warning.confirm_email',
  share: 'error_log.share_warning.confirm_share',
};

type ErrorLogShareWarningDialogProps = {
  action: ErrorLogShareAction | null;
  hideChecked: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onHideCheckedChange: (checked: boolean) => void;
  visible: boolean;
};

/**
 * Warning before an error report leaves the device. Confirm names the action that was pressed.
 * The checkbox starts unchecked each time the dialog opens.
 */
export function ErrorLogShareWarningDialog({
  action,
  hideChecked,
  onCancel,
  onConfirm,
  onHideCheckedChange,
  visible,
}: ErrorLogShareWarningDialogProps) {
  const { t } = useTranslation();
  const confirmKey = action === null ? null : CONFIRM_LABEL_KEYS[action];

  return (
    <ConfirmDialog
      accessory={
        <CheckboxRow
          checked={hideChecked}
          label={t('error_log.share_warning.do_not_show_again')}
          onPress={() => {
            onHideCheckedChange(!hideChecked);
          }}
          testID="error-log-share-warning-hide"
        />
      }
      body={t('error_log.share_warning.body')}
      cancelLabel={t('misc.cancel')}
      cancelTestID="error-log-share-warning-cancel"
      confirmLabel={confirmKey === null ? undefined : t(confirmKey)}
      confirmTestID="error-log-share-warning-confirm"
      onCancel={onCancel}
      onConfirm={onConfirm}
      testID="error-log-share-warning"
      title={t('error_log.share_warning.title')}
      visible={visible && action !== null}
    />
  );
}

type ErrorLogShareWarningControls = {
  action: ErrorLogShareAction | null;
  hideChecked: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onHideCheckedChange: (checked: boolean) => void;
  request: (action: ErrorLogShareAction, proceed: () => void) => void;
  visible: boolean;
};

/**
 * One in-flight share at a time. A press while the dialog is open, or while the choice is being
 * saved, does nothing. A saved choice runs the action without the dialog. A failed save still
 * runs the action they confirmed.
 */
export function useErrorLogShareWarning(): ErrorLogShareWarningControls {
  const [visible, setVisible] = useState(false);
  const [hideChecked, setHideChecked] = useState(false);
  const [action, setAction] = useState<ErrorLogShareAction | null>(null);
  const pendingRef = useRef<(() => void) | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const request = useCallback((next: ErrorLogShareAction, proceed: () => void) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    void isErrorLogShareWarningHidden().then((hidden) => {
      if (!mountedRef.current) {
        busyRef.current = false;
        return;
      }
      if (hidden) {
        busyRef.current = false;
        proceed();
        return;
      }
      pendingRef.current = proceed;
      setHideChecked(false);
      setAction(next);
      setVisible(true);
    });
  }, []);

  const onCancel = useCallback(() => {
    pendingRef.current = null;
    busyRef.current = false;
    setVisible(false);
    setHideChecked(false);
    setAction(null);
  }, []);

  const onConfirm = useCallback(() => {
    const proceed = pendingRef.current;
    const shouldHide = hideChecked;
    pendingRef.current = null;
    setVisible(false);
    setHideChecked(false);
    setAction(null);
    if (proceed === null) {
      busyRef.current = false;
      return;
    }
    if (!shouldHide) {
      busyRef.current = false;
      proceed();
      return;
    }
    void hideErrorLogShareWarning()
      .catch((error: unknown) => {
        console.warn('Could not save the error log share warning choice', error);
      })
      .finally(() => {
        busyRef.current = false;
        if (mountedRef.current) {
          proceed();
        }
      });
  }, [hideChecked]);

  return {
    action,
    hideChecked,
    onCancel,
    onConfirm,
    onHideCheckedChange: setHideChecked,
    request,
    visible,
  };
}
