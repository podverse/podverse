import React, { useMemo } from 'react';

import { CoreLivestreams } from '../../../components/Core/Livestream/CoreLivestreams';
import { HowToStartInfo } from '../../../components/HowToStartInfo/HowToStartInfo';
import { WebListLoadingSpinner } from '../../../components/LoadingSpinner/WebListLoadingSpinner';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { useAccount } from '../../../contexts/Account';
import { useUpcomingAddByRSSLivestreams } from '../../../hooks/useUpcomingAddByRSSLivestreams';
import { mergeSubscribedLivestreamEntries } from '../../../utils/subscribed/mergeSubscribedLivestreams';
import { itemListEmptyWait } from '../../../utils/subscribed/subscribedListPaint';
import { useLivestreamsPageContext } from './LivestreamsPageContext';

export const LivestreamsPageList: React.FC = () => {
  const { filterParams, setFilterParams, items, totalPages, isLoading, scope } =
    useLivestreamsPageContext();
  const { loggedInAccount } = useAccount();
  const addByRSS = useUpcomingAddByRSSLivestreams(scope === 'subscribed' && !!loggedInAccount);
  const pageMixesStoredItems =
    scope === 'subscribed' && loggedInAccount !== null && filterParams.page === 1;
  // Mixing pages wait until the stored read finishes, even when the server page already has
  // rows, so Add by RSS items do not insert after the first paint.
  const emptyWait = itemListEmptyWait({
    subscribed: scope === 'subscribed',
    serverRowCount: items.length,
    feedsReady: addByRSS.isReady,
    pageMixesStoredItems,
  });
  const entries = useMemo(
    () =>
      addByRSS.items.length === 0
        ? undefined
        : mergeSubscribedLivestreamEntries({
            serverItems: items,
            addByRSSItems: addByRSS.items,
            page: filterParams.page,
          }),
    [addByRSS.items, filterParams.page, items]
  );

  return (
    <>
      {scope === 'subscribed' && !loggedInAccount && (
        <HowToStartInfo rows={entries ?? items} totalPages={totalPages} />
      )}
      {emptyWait ? (
        <WebListLoadingSpinner isLoading />
      ) : (
        <CoreLivestreams
          page={filterParams.page}
          setPage={(page) => setFilterParams({ page })}
          items={items}
          totalPages={totalPages}
          showSubscribeMessage={scope === 'subscribed' && !loggedInAccount}
          viewSelected="rows"
          showChannelInfo
          showLiveItemStatus
          entries={entries}
        />
      )}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </>
  );
};
