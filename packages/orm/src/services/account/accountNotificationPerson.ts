import { getDataSourceReadWrite } from '@orm/context.js';
import { AccountNotificationPerson } from '@orm/entities/account/accountNotificationPerson.js';
import { Person } from '@orm/entities/person/person.js';
import { Equal } from 'typeorm';

import { AccountFollowingPersonService, PersonMissingError } from './accountFollowingPerson.js';

export type PersonAppearanceCreditRecord = {
  itemId: number;
  personId: number;
  personIdText: string;
  displayName: string;
  kind: 'guest' | 'hosted';
};

export type PersonAppearanceSubscriberRecord = {
  accountId: number;
  personId: number;
  notifyForHostedShows: boolean;
  locale: string;
};

export type PersonAppearanceFanout = {
  creditsByItemId: Map<number, PersonAppearanceCreditRecord[]>;
  subscribers: PersonAppearanceSubscriberRecord[];
  coveredAccountIds: number[];
};

export class PersonNotificationMissingError extends Error {
  constructor() {
    super('Person notifications are off');
    this.name = 'PersonNotificationMissingError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rowsOf(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(isRecord);
}

function intField(row: Record<string, unknown>, key: string): number | null {
  const value = row[key];
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value)) {
    return Number(value);
  }
  return null;
}

function textField(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' && value !== '' ? value : null;
}

function boolField(row: Record<string, unknown>, key: string): boolean {
  const value = row[key];
  if (typeof value === 'boolean') {
    return value;
  }
  return value === 't' || value === 'true' || value === '1';
}

type NamedPerson = {
  personId: number;
  personIdText: string;
  displayName: string;
};

function namedPerson(row: Record<string, unknown>): NamedPerson | null {
  const personId = intField(row, 'person_id');
  const personIdText = textField(row, 'person_id_text');
  const displayName = textField(row, 'display_name');
  if (personId === null || personIdText === null || displayName === null) {
    return null;
  }
  return { displayName, personId, personIdText };
}

export class AccountNotificationPersonService {
  async enable(accountId: number, personIdText: string): Promise<AccountNotificationPerson> {
    await new AccountFollowingPersonService().followPerson(accountId, personIdText);
    const manager = getDataSourceReadWrite().manager;
    const person = await manager.getRepository(Person).findOne({
      where: { id_text: personIdText },
    });
    if (person === null) {
      throw new PersonMissingError();
    }
    const repo = manager.getRepository(AccountNotificationPerson);
    const existing = await repo.findOne({
      where: { account_id: Equal(accountId), person_id: Equal(person.id) },
    });
    if (existing !== null) {
      return existing;
    }
    const created = new AccountNotificationPerson();
    created.account_id = accountId;
    created.person_id = person.id;
    created.person_id_text = person.id_text;
    created.notify_for_hosted_shows = true;
    return repo.save(created);
  }

  async disable(accountId: number, personIdText: string): Promise<void> {
    await getDataSourceReadWrite().manager.getRepository(AccountNotificationPerson).delete({
      account_id: accountId,
      person_id_text: personIdText,
    });
  }

  async setHostedShows(
    accountId: number,
    personIdText: string,
    notifyForHostedShows: boolean
  ): Promise<AccountNotificationPerson> {
    const repo = getDataSourceReadWrite().manager.getRepository(AccountNotificationPerson);
    const row = await repo.findOne({
      where: { account_id: Equal(accountId), person_id_text: personIdText },
    });
    if (row === null) {
      throw new PersonNotificationMissingError();
    }
    row.notify_for_hosted_shows = notifyForHostedShows;
    return repo.save(row);
  }

  /**
   * Credits, subscribers, and accounts whose show alert already covers this parse.
   * Null when the channel is missing or hidden from the directory.
   */
  async loadFanout(params: {
    channelId: number;
    itemIds: number[];
    coveringType: string;
    defaultLocale: string;
  }): Promise<PersonAppearanceFanout | null> {
    const manager = getDataSourceReadWrite().manager;
    const visibilityRows = rowsOf(
      await manager.query(
        `SELECT COALESCE(policy.public_visible, true) AS public_visible
         FROM channel
         LEFT JOIN feed_policy policy ON policy.feed_id = channel.feed_id
         WHERE channel.id = $1`,
        [params.channelId]
      )
    );
    const visibility = visibilityRows[0];
    if (visibility === undefined || !boolField(visibility, 'public_visible')) {
      return null;
    }

    const hosted = rowsOf(
      await manager.query(
        `SELECT cp.person_id AS person_id,
                p.id_text AS person_id_text,
                p.display_name AS display_name
         FROM channel_person cp
         INNER JOIN person p ON p.id = cp.person_id
         WHERE cp.channel_id = $1
           AND cp.person_id IS NOT NULL`,
        [params.channelId]
      )
    )
      .map(namedPerson)
      .filter((person): person is NamedPerson => person !== null);

    const guests = rowsOf(
      await manager.query(
        `SELECT ip.item_id AS item_id,
                ip.person_id AS person_id,
                p.id_text AS person_id_text,
                p.display_name AS display_name
         FROM item_person ip
         INNER JOIN person p ON p.id = ip.person_id
         WHERE ip.item_id = ANY($1::int[])
           AND ip.person_id IS NOT NULL`,
        [params.itemIds]
      )
    );

    const hostedIds = new Set(hosted.map((person) => person.personId));
    const creditsByItemId = new Map<number, PersonAppearanceCreditRecord[]>();
    const personIds = new Set(hostedIds);
    for (const itemId of params.itemIds) {
      const credits: PersonAppearanceCreditRecord[] = hosted.map((person) => ({
        displayName: person.displayName,
        itemId,
        kind: 'hosted',
        personId: person.personId,
        personIdText: person.personIdText,
      }));
      const seen = new Set(hostedIds);
      for (const row of guests) {
        if (intField(row, 'item_id') !== itemId) {
          continue;
        }
        const person = namedPerson(row);
        if (person === null || seen.has(person.personId)) {
          continue;
        }
        seen.add(person.personId);
        personIds.add(person.personId);
        credits.push({
          displayName: person.displayName,
          itemId,
          kind: 'guest',
          personId: person.personId,
          personIdText: person.personIdText,
        });
      }
      creditsByItemId.set(itemId, credits);
    }

    if (personIds.size === 0) {
      return { coveredAccountIds: [], creditsByItemId, subscribers: [] };
    }

    const subscribers = rowsOf(
      await manager.query(
        `SELECT anp.account_id AS account_id,
                anp.person_id AS person_id,
                anp.notify_for_hosted_shows AS notify_for_hosted_shows,
                COALESCE(locale_row.locale, $2) AS locale
         FROM account_notification_person anp
         INNER JOIN account_following_person afp
           ON afp.account_id = anp.account_id
          AND afp.person_id = anp.person_id
         INNER JOIN account_membership_status status
           ON status.account_id = anp.account_id
         LEFT JOIN account_settings settings
           ON settings.account_id = anp.account_id
         LEFT JOIN account_settings_locale locale_row
           ON locale_row.account_settings_id = settings.id
         WHERE anp.person_id = ANY($1::int[])
           AND status.membership_expires_at IS NOT NULL
           AND status.membership_expires_at >= now()
           AND status.allow_notifications IS DISTINCT FROM FALSE`,
        [[...personIds], params.defaultLocale]
      )
    )
      .map((row): PersonAppearanceSubscriberRecord | null => {
        const accountId = intField(row, 'account_id');
        const personId = intField(row, 'person_id');
        const locale = textField(row, 'locale') ?? params.defaultLocale;
        if (accountId === null || personId === null) {
          return null;
        }
        return {
          accountId,
          locale,
          notifyForHostedShows: boolField(row, 'notify_for_hosted_shows'),
          personId,
        };
      })
      .filter((row): row is PersonAppearanceSubscriberRecord => row !== null);

    const accountIds = [...new Set(subscribers.map((subscriber) => subscriber.accountId))];
    if (accountIds.length === 0) {
      return { coveredAccountIds: [], creditsByItemId, subscribers };
    }

    const coveredAccountIds = rowsOf(
      await manager.query(
        `SELECT DISTINCT anc.account_id AS account_id
         FROM account_notification_channel anc
         INNER JOIN account_notification_channel_type anct
           ON anct.account_notification_channel_id = anc.id
         WHERE anc.channel_id = $1
           AND anct.type = $2
           AND anc.account_id = ANY($3::int[])`,
        [params.channelId, params.coveringType, accountIds]
      )
    )
      .map((row) => intField(row, 'account_id'))
      .filter((accountId): accountId is number => accountId !== null);

    return { coveredAccountIds, creditsByItemId, subscribers };
  }
}
