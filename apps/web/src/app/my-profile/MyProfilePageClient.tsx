'use client';

import type { DTOAccount } from '@podverse/helpers';

import { MainChipColumn } from '../../components/Main/MainChipColumn';
import { MainWrapper } from '../../components/Main/MainWrapper';
import { ProfileHeader } from '../../components/Media/Profile/ProfileHeader';
import { MyProfilePageContentContextProvider } from './MyProfilePageContentContext';
import { MyProfilePageContentList } from './MyProfilePageContentList';
import { MyProfilePageContentListHeader } from './MyProfilePageContentListHeader';

interface MyProfilePageClientProps {
  ssrAccount: DTOAccount;
}

export function MyProfilePageClient(props: MyProfilePageClientProps) {
  const { ssrAccount } = props;

  return (
    <MyProfilePageContentContextProvider account={ssrAccount}>
      <MainWrapper>
        <ProfileHeader account={ssrAccount} isOwnProfile={true} />
        <MainChipColumn chips={<MyProfilePageContentListHeader />}>
          <MyProfilePageContentList />
        </MainChipColumn>
      </MainWrapper>
    </MyProfilePageContentContextProvider>
  );
}
