'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import { ButtonTabs } from '@podverse/ui';

import { ListHeader } from '../../components/List/ListHeader';
import { QueueHistoryMembershipBanner } from '../../components/Queue/QueueHistoryMembershipBanner';
import { useAccount } from '../../contexts/Account';
import { useMembershipGate } from '../../hooks/useMembershipGate';
import { showQueueHistoryMembershipBanner } from '../../lib/queue/queueHistoryMembershipBanner';
import { useQueuesPageContext } from './QueuesPageContext';

export const QueuesPageListHeader: React.FC = () => {
  const { filterParams, mediumTabsVisible, setFilterParams } = useQueuesPageContext();
  const { loggedInAccount } = useAccount();
  const { evaluateFeature } = useMembershipGate();
  const tMedia = useTranslations('media');
  const membershipBanner = showQueueHistoryMembershipBanner({
    isSignedIn: loggedInAccount !== null,
    queueSyncAllowed: evaluateFeature('queue_history_sync').allowed,
  }) ? (
    <QueueHistoryMembershipBanner testID="queue-membership-banner" />
  ) : null;

  if (!mediumTabsVisible) {
    return (
      <>
        {membershipBanner}
        <ListHeader />
      </>
    );
  }

  const belowButtons = [
    {
      key: 'av',
      label: tMedia('podcast.podcasts'),
      onClick: () => setFilterParams({ ...filterParams, medium: 'av' }),
    },
    {
      key: 'music',
      label: tMedia('music.music'),
      onClick: () => setFilterParams({ ...filterParams, medium: 'music' }),
    },
  ];

  return (
    <>
      {membershipBanner}
      <ListHeader
        belowButtons={
          <div>
            <ButtonTabs buttonTabs={belowButtons} selectedKey={filterParams.medium ?? 'av'} />
          </div>
        }
      />
    </>
  );
};
