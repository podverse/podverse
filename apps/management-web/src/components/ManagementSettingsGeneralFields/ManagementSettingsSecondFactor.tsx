'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button, Divider, StackForm, TextInput } from '@podverse/ui';

import {
  secondFactorDisable,
  secondFactorEnroll,
  secondFactorEnrollConfirm,
  secondFactorStatus,
} from '../../lib/requests/auth';

export function ManagementSettingsSecondFactor() {
  const tMisc = useTranslations('misc');
  const tTwoFactor = useTranslations('two_factor');
  const [enrolled, setEnrolled] = useState(false);
  const [mode, setMode] = useState<'optional' | 'required'>('optional');
  const [manualKey, setManualKey] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);

  useEffect(() => {
    void secondFactorStatus()
      .then((status) => {
        setEnrolled(status.enrolled);
        setMode(status.mode);
      })
      .catch(() => {
        setEnrolled(false);
      });
  }, []);

  const explanation =
    manualKey !== null
      ? tTwoFactor('second_factor_setup_help')
      : enrolled
        ? tTwoFactor('second_factor_on')
        : tTwoFactor('second_factor_intro');

  return (
    <>
      <Divider withSpacing />
      <h2>{tTwoFactor('second_factor_settings')}</h2>
      <p id="second-factor-explanation">{explanation}</p>
      {backupCodes !== null ? (
        <pre data-testid="second-factor-backup-codes">{backupCodes.join('\n')}</pre>
      ) : null}
      {manualKey !== null ? <p data-testid="second-factor-manual-key">{manualKey}</p> : null}
      {manualKey !== null ? (
        <StackForm
          onSubmit={(event) => {
            event.preventDefault();
            void secondFactorEnrollConfirm({ code }).then((confirmed) => {
              setBackupCodes(confirmed.backupCodes ?? null);
              setEnrolled(true);
              setManualKey(null);
            });
          }}
        >
          <TextInput
            eyebrow={tTwoFactor('second_factor_code')}
            id="management-second-factor-code"
            onChange={(event) => setCode(event.target.value)}
            value={code}
          />
          <Button type="submit">{tMisc('confirm')}</Button>
        </StackForm>
      ) : null}
      {!enrolled && manualKey === null ? (
        <Button
          id="second-factor-enable"
          onClick={() => {
            void secondFactorEnroll().then((started) => {
              setManualKey(started.manualKey ?? null);
            });
          }}
          type="button"
        >
          {tTwoFactor('second_factor_enable')}
        </Button>
      ) : null}
      {enrolled && mode === 'optional' ? (
        <StackForm
          onSubmit={(event) => {
            event.preventDefault();
            void secondFactorDisable({ code, password }).then(() => {
              setEnrolled(false);
            });
          }}
        >
          <TextInput
            eyebrow={tMisc('password')}
            id="management-second-factor-password"
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            value={password}
          />
          <TextInput
            eyebrow={tTwoFactor('second_factor_code')}
            id="management-second-factor-disable-code"
            onChange={(event) => setCode(event.target.value)}
            value={code}
          />
          <Button type="submit" variant="danger">
            {tTwoFactor('second_factor_disable')}
          </Button>
        </StackForm>
      ) : null}
    </>
  );
}
