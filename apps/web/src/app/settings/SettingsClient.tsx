'use client';

import { useTranslations } from 'next-intl';

import { MainColumnStack, MainHeader, MainSidebarLayout } from '@podverse/ui';

import { MainWrapper } from '../../components/Main/MainWrapper';
import { Settings } from '../../components/Settings/Settings';

export function SettingsClient() {
  const tMisc = useTranslations('misc');

  return (
    <>
      <MainHeader title={tMisc('settings')} />
      <MainWrapper>
        <MainSidebarLayout>
          <MainColumnStack constrain={false}>
            <Settings />
          </MainColumnStack>
        </MainSidebarLayout>
      </MainWrapper>
    </>
  );
}
