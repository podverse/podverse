import React from 'react';

import { ListHistoryResources } from '../../components/List/Queues/ListHistoryResources';
import { WebLoadingSpinnerOverlay } from '../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { useHistoryPageContext } from './HistoryPageContext';

export const HistoryPageList: React.FC = () => {
  const {
    filterParams,
    setFilterParams,
    queueResources,
    setQueueResources,
    isLoading,
    showLoginMessage,
    totalPages,
  } = useHistoryPageContext();
  const { page } = filterParams;

  const onRemoved = (id: number) => {
    setQueueResources(queueResources.filter((resource) => resource.id !== id));
  };

  return (
    <>
      <ListHistoryResources
        isLoading={isLoading}
        onRemoved={onRemoved}
        page={page}
        setPage={(page) => setFilterParams({ ...filterParams, page })}
        totalPages={totalPages}
        queueResources={queueResources}
        showLoginMessage={showLoginMessage}
      />
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </>
  );
};
