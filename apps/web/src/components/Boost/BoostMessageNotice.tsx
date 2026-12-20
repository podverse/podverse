'use client';

import { useRouter } from 'next/navigation';
import { FaCircleQuestion } from 'react-icons/fa6';

import { useModals } from '../../contexts/Modals';
import { IconButton } from '../Media/Header/IconButton';

import styles from '../../styles/components/Boost/BoostForm.module.scss';

type Translator = (key: string, values?: Record<string, string | number>) => string;

type BoostMessageNoticeProps = {
  tValue: Translator;
  tMisc: Translator;
  /** When true, use app-donation message instead of podcast message. */
  isAppDonate?: boolean;
};

export const BoostMessageNotice = ({
  tValue,
  tMisc,
  isAppDonate = false,
}: BoostMessageNoticeProps) => {
  const router = useRouter();
  const { setModalBoost } = useModals();
  const notEnabledKey = isAppDonate
    ? 'boost_messages.not_enabled_app'
    : 'boost_messages.not_enabled';
  const moreInfoLabel = tMisc('more_info');
  return (
    <div className={styles.boostMessageNotice}>
      <span>{tValue(notEnabledKey)}</span>
      <IconButton
        onClick={() => {
          setModalBoost({ channel: null, item: null });
          router.push('/v4v/metaboost');
        }}
        ariaLabel={moreInfoLabel}
        title={moreInfoLabel}
        color="secondary"
        className={styles.helpIcon}
      >
        <FaCircleQuestion />
      </IconButton>
    </div>
  );
};
