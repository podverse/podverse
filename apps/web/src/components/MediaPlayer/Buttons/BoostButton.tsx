'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FaCommentDollar } from 'react-icons/fa6';

import { useModals } from '../../../contexts/Modals';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { databaseChannelNeedsFetch, databaseItemNeedsFetch } from './playerBoostTarget';
import { usePlayerBoostTarget } from './usePlayerBoostTarget';

import styles from '../../../styles/components/MediaPlayer/Buttons/BoostButton.module.scss';

export const BoostButton = () => {
  const target = usePlayerBoostTarget();
  const { setModalBoost } = useModals();
  const tValue = useTranslations('value');
  const [isOpening, setIsOpening] = useState(false);

  if (target === null) {
    return null;
  }

  const { channel, item } = target;

  return (
    <button
      className={styles.boostButton}
      aria-label={tValue('boost')}
      data-testid="media-player-boost-button"
      disabled={isOpening}
      onClick={() => {
        if (!databaseChannelNeedsFetch(channel) && !databaseItemNeedsFetch(item)) {
          setModalBoost({ channel, item });
          return;
        }
        setIsOpening(true);
        void (async () => {
          try {
            const resolvedChannel = databaseChannelNeedsFetch(channel)
              ? await getApiRequestService().reqChannelGetByIdOrIdText(channel.id_text)
              : channel;
            let resolvedItem = item;
            if (item !== null && databaseItemNeedsFetch(item)) {
              try {
                resolvedItem = await getApiRequestService().reqItemGetByIdOrIdText(item.id_text);
              } catch {
                resolvedItem = item;
              }
            }
            setModalBoost({ channel: resolvedChannel, item: resolvedItem });
          } catch {
            return;
          } finally {
            setIsOpening(false);
          }
        })();
      }}
      type="button"
    >
      <FaCommentDollar aria-hidden />
    </button>
  );
};
