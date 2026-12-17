import { getTranslations } from 'next-intl/server';

import { MainColumnStack, MainHeader, MainSidebarLayout } from '@podverse/ui';

import { BoostsAgreementDocument } from '../../../components/Legal/BoostsAgreementDocument';
import { MainWrapper } from '../../../components/Main/MainWrapper';

export async function generateMetadata() {
  const t = await getTranslations('boosts_agreement');
  return { title: t('title') };
}

export default async function BoostsAgreementPage() {
  const t = await getTranslations('boosts_agreement');

  return (
    <>
      <MainHeader title={t('title')} />
      <MainWrapper>
        <MainSidebarLayout>
          <MainColumnStack>
            <BoostsAgreementDocument />
          </MainColumnStack>
        </MainSidebarLayout>
      </MainWrapper>
    </>
  );
}
