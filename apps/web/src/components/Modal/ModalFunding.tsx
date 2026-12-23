'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import { FormStack, Modal } from '@podverse/ui';

import { useModals } from '../../contexts/Modals';
import { Link } from '../Link/Link';

import styles from '../../styles/components/Modal/ModalFunding.module.scss';

export const ModalFunding: React.FC = () => {
  const tInfo = useTranslations('info');
  const tMisc = useTranslations('misc');
  const header = tInfo('funding');
  const { modalFunding, setModalFunding } = useModals();

  const isOpen =
    (modalFunding.channel_fundings && modalFunding.channel_fundings.length > 0) ||
    (modalFunding.item_fundings && modalFunding.item_fundings.length > 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setModalFunding({ channel_fundings: [], item_fundings: [] })}
      closeButtonAriaLabel={tMisc('close_modal')}
      header={header}
      ariaLabel={header}
    >
      <FormStack>
        <ul className={styles.fundingLinksList}>
          {modalFunding.channel_fundings?.map((channel_funding, idx) => (
            <li key={idx} className={styles.fundingLinkItem}>
              <Link
                href={channel_funding.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.fundingLink}
              >
                {channel_funding.title?.trim() || channel_funding.url}
              </Link>
            </li>
          ))}
          {modalFunding.item_fundings?.map((item_funding, idx) => (
            <li key={idx} className={styles.fundingLinkItem}>
              <Link
                href={item_funding.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.fundingLink}
              >
                {item_funding.title?.trim() || item_funding.url}
              </Link>
            </li>
          ))}
        </ul>
      </FormStack>
    </Modal>
  );
};
