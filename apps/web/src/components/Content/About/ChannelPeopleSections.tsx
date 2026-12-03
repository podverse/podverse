'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import type {
  DTOChannelPerson,
  DTOChannelPersonRoles,
  DTOPersonAppearance,
} from '@podverse/helpers';

import { getApiRequestService } from '../../../factories/apiRequestService';
import { ContentExpandableRows } from '../ContentExpandableRows';
import { ContentPeopleRow } from './ContentPeopleRow';

import styles from '../../../styles/components/Content/About/ContentPeopleRows.module.scss';

type ChannelPeopleSectionsProps = {
  channelIdText: string;
  channelPersons: DTOChannelPerson[];
};

export const ChannelPeopleSections = ({
  channelIdText,
  channelPersons,
}: ChannelPeopleSectionsProps) => {
  const tInfo = useTranslations('info');
  const [appearances, setAppearances] = useState<DTOPersonAppearance[]>([]);
  const [roleLists, setRoleLists] = useState<DTOChannelPersonRoles[]>([]);

  useEffect(() => {
    let cancelled = false;
    getApiRequestService()
      .reqChannelPersonAppearances(channelIdText, { limit: 50, page: 1 })
      .then((response) => {
        if (!cancelled) {
          setAppearances(response.data);
          setRoleLists(response.roles ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAppearances([]);
          setRoleLists([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [channelIdText]);

  const rolesFor = (idText: string | null | undefined, fallbackRole: string | null): string[] => {
    if (idText !== null && idText !== undefined && idText !== '') {
      const listed = roleLists.find((row) => row.id_text === idText);
      if (listed !== undefined && listed.roles.length > 0) {
        return listed.roles;
      }
    }
    if (fallbackRole !== null && fallbackRole.trim() !== '') {
      return [fallbackRole.trim()];
    }
    return [];
  };

  const castRows = channelPersons.map((channelPerson) => (
    <ContentPeopleRow
      channel_person={channelPerson}
      key={channelPerson.id}
      titles={rolesFor(channelPerson.person_id_text, channelPerson.role)}
    />
  ));
  const appearanceRows = appearances.map((appearance) => (
    <ContentPeopleRow
      appearance={appearance}
      key={appearance.id_text}
      titles={rolesFor(appearance.id_text, null)}
    />
  ));

  return (
    <div>
      {castRows.length > 0 ? (
        <section>
          <h2 className={styles.sectionTitle}>{tInfo('people.cast')}</h2>
          <ContentExpandableRows rows={castRows} rowsClassName={styles.rows} />
        </section>
      ) : null}
      {appearanceRows.length > 0 ? (
        <section>
          <h2 className={styles.sectionTitle}>{tInfo('people.appearances')}</h2>
          <ContentExpandableRows rows={appearanceRows} rowsClassName={styles.rows} />
        </section>
      ) : null}
    </div>
  );
};
