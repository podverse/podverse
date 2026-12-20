'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { getAccountSignupModeCapabilities } from '@podverse/helpers';
import { Button, Divider } from '@podverse/ui';

import { useAccount } from '../../../../contexts/Account';
import { useConfig } from '../../../../contexts/Config';
import { getApiRequestService } from '../../../../factories/apiRequestService';
import { handleRateLimitAlert } from '../../../../utils/rateLimit/rateLimitAlert';
import { dismissToast, showToast, showToastLoading } from '../../../Toast/Toast';
import { SettingsSection } from '../../SettingsSection';
import { ModalChangeEmail } from './ModalChangeEmail';
import { ModalChangePassword } from './ModalChangePassword';
import { ModalDeleteAccount } from './ModalDeleteAccount';
import { SettingsMembership } from './SettingsMembership';
import { SettingsSecondFactor } from './SettingsSecondFactor';
import { SettingsSessions } from './SettingsSessions';
import { SettingsTerms } from './SettingsTerms';

export function SettingsAccount() {
  const tSettings = useTranslations('settings');
  const tAccountAccess = useTranslations('account_access');
  const tMisc = useTranslations('misc');
  const locale = useLocale();
  const { loggedInAccount } = useAccount();
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isChangeEmailModalOpen, setIsChangeEmailModalOpen] = useState(false);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const config = useConfig();
  const signupMode = config.public.account.signupMode;
  const capabilities = getAccountSignupModeCapabilities(signupMode);

  const userEmail = loggedInAccount?.account_credentials?.email || '';

  const handleDownloadData = async () => {
    setIsDownloading(true);

    // Show loading toast (lazy-loaded toast module)
    const loadingToastId = await showToastLoading(tSettings('account.download_my_data_loading'));

    try {
      const blob: Blob = await getApiRequestService().reqAccountDownloadData();

      // Download zip file
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `podverse-data-export-${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Dismiss loading toast and show success
      dismissToast(loadingToastId);
      showToast(tSettings('account.download_my_data_success'), 'success');
    } catch (error) {
      console.error('[SettingsAccount.downloadData] Error:', error);
      // Dismiss loading toast
      dismissToast(loadingToastId);

      const rateLimitErrorHandled = await handleRateLimitAlert(error, locale, tMisc);
      if (!rateLimitErrorHandled) {
        // Rate limit not handled, show error toast
        showToast(tSettings('account.download_my_data_error'), 'error');
      }
      // If rate limit was handled, handleRateLimitAlert already showed an alert
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <SettingsSecondFactor />
      <Divider withSpacing />
      <SettingsMembership />
      <Divider withSpacing />
      <SettingsTerms />
      <Divider withSpacing />
      {capabilities.canUseEmailVerificationFlows && (
        <>
          <SettingsSection>
            <h3>{tSettings('account.change_email')}</h3>
            <Button
              type="button"
              onClick={() => setIsChangeEmailModalOpen(true)}
              variant="primary"
              description={tSettings('account.change_email_description')}
            >
              {tSettings('account.change_email')}
            </Button>
            <ModalChangeEmail
              isOpen={isChangeEmailModalOpen}
              onClose={() => setIsChangeEmailModalOpen(false)}
            />
          </SettingsSection>
          <Divider withSpacing />
        </>
      )}
      <SettingsSection>
        <h3>{tSettings('account.change_password.heading')}</h3>
        <Button
          type="button"
          onClick={() => setIsChangePasswordModalOpen(true)}
          variant="primary"
          description={tSettings('account.change_password.description')}
        >
          {tSettings('account.change_password.heading')}
        </Button>
        <ModalChangePassword
          isOpen={isChangePasswordModalOpen}
          onClose={() => setIsChangePasswordModalOpen(false)}
        />
      </SettingsSection>
      <Divider withSpacing />
      <SettingsSection>
        <h3>{tSettings('account.download_my_data')}</h3>
        <Button
          type="button"
          onClick={handleDownloadData}
          variant="primary"
          description={tSettings('account.download_my_data_description')}
          isLoading={isDownloading}
          disabled={isDownloading}
        >
          {tSettings('account.download_my_data')}
        </Button>
      </SettingsSection>
      <Divider withSpacing />
      <SettingsSessions />
      <Divider withSpacing />
      <SettingsSection>
        <h3>{tAccountAccess('delete_button')}</h3>
        <Button
          type="button"
          onClick={() => setIsDeleteModalOpen(true)}
          variant="danger"
          description={tSettings('account.delete_account_description')}
        >
          {tAccountAccess('delete_button')}
        </Button>
        <ModalDeleteAccount
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          userEmail={userEmail}
        />
      </SettingsSection>
    </>
  );
}
