'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import type { FundingLink } from '@podverse/helpers';

import { Link } from '../../Link/Link';

import styles from '../../../styles/components/Content/Funding/FundingLinksSection.module.scss';

type FundingLinksSectionProps = {
  fundings: readonly FundingLink[];
  testIDPrefix: string;
};

/**
 * Publisher support links from an Add by RSS feed. The label falls back to the URL when the
 * feed gives no link title.
 */
export const FundingLinksSection: React.FC<FundingLinksSectionProps> = ({
  fundings,
  testIDPrefix,
}) => {
  const tInfo = useTranslations('info');

  if (fundings.length === 0) {
    return null;
  }

  return (
    <div className={styles.wrapper} data-testid={`${testIDPrefix}-funding`}>
      <p className={styles.intro}>{tInfo('funding_support')}</p>
      <ul aria-label={tInfo('funding')} className={styles.links}>
        {fundings.map((funding) => {
          const title = funding.title?.trim() ?? '';
          const label = title.length > 0 ? title : funding.url;
          return (
            <li key={funding.id} data-testid={`${testIDPrefix}-funding-link-${funding.id}`}>
              <Link
                className={styles.link}
                href={funding.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
