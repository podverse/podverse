'use client';

import { useTranslations } from 'next-intl';

import type { DTOChannelPerson, DTOItemPerson, DTOPersonAppearance } from '@podverse/helpers';
import { buildPersonPath, commaSeparatedLine, personCreditHttpUrl } from '@podverse/helpers';

import { IMAGES } from '../../../constants/images';
import { Link } from '../../Link/Link';
import { PersonPortrait } from '../../Person/PersonPortrait';

import styles from '../../../styles/components/Content/About/ContentPeopleRow.module.scss';

/** A credit that stays on the device. It never links to a person page. */
export type ContentPeoplePlainCredit = {
  appearanceCount?: number;
  href?: string | null;
  img?: string | null;
  name: string;
  role?: string | null;
  /** Titles on this channel, most frequent first. */
  roles?: readonly string[];
};

type ContentPeopleRowProps = {
  appearance?: DTOPersonAppearance;
  channel_person?: DTOChannelPerson;
  item_person?: DTOItemPerson;
  plain?: ContentPeoplePlainCredit;
  /** Titles on this channel, most frequent first. */
  titles?: readonly string[];
};

export const ContentPeopleRow = ({
  appearance,
  channel_person,
  item_person,
  plain,
  titles,
}: ContentPeopleRowProps) => {
  const tInfo = useTranslations('info');
  const credit = item_person ?? channel_person;
  const name = plain?.name ?? appearance?.display_name ?? credit?.name ?? '';
  const imageUrl = personCreditHttpUrl(plain?.img ?? appearance?.img ?? credit?.img ?? null);
  const personIdText =
    plain !== undefined ? null : (appearance?.id_text ?? credit?.person_id_text ?? null);
  const website = personCreditHttpUrl(
    plain !== undefined ? (plain.href ?? null) : (credit?.href ?? null)
  );
  const role = plain !== undefined ? (plain.role ?? null) : (credit?.role ?? null);
  const appearanceCount =
    plain?.appearanceCount !== undefined
      ? plain.appearanceCount
      : appearance !== undefined
        ? appearance.item_count
        : null;
  const titleLabels = plain?.roles ?? titles ?? appearance?.roles;
  const titlesLine = commaSeparatedLine(titleLabels);
  const showRole = titlesLine === '' && role !== null && role !== '';

  if (name === '') {
    return null;
  }

  const nameNode =
    personIdText !== null && personIdText !== '' ? (
      <Link className={styles.name} href={buildPersonPath(personIdText)}>
        {name}
      </Link>
    ) : (
      <div className={styles.name}>{name}</div>
    );

  return (
    <div className={styles.row}>
      <PersonPortrait alt={name} size={IMAGES.LIST.PODCASTS.SIZE} url={imageUrl} />
      <div className={styles.text}>
        {nameNode}
        {titlesLine !== '' ? <div className={styles.line}>{titlesLine}</div> : null}
        {showRole ? <div className={styles.line}>{role}</div> : null}
        {appearanceCount !== null ? (
          <div className={styles.line}>
            {tInfo('people.appearance_count', { count: appearanceCount })}
          </div>
        ) : null}
        {website !== null ? (
          <Link
            aria-label={tInfo('people.link_to_persons_webpage')}
            className={styles.line}
            color="secondary"
            href={website}
            rel="noopener noreferrer"
            target="_blank"
            title={tInfo('people.website')}
          >
            {tInfo('people.website')}
          </Link>
        ) : null}
      </div>
    </div>
  );
};
